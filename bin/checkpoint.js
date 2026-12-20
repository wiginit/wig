#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as git from '../lib/git.js';
import * as log from '../lib/log.js';
import * as projects from '../lib/projects.js';
import * as store from '../lib/store.js';
import * as update from '../lib/update.js';
import { exportProjectPdf } from '../lib/pdf.js';
import {
  bold, dim, green, red, yellow, num, signed, slugify, table, today, truncate,
} from '../lib/util.js';

const TOOL_ROOT = path.resolve(fileURLToPath(import.meta.url), '../..');
const TEMPLATE_DIR = path.join(TOOL_ROOT, 'templates', 'project');
const IGNORED_ENTRIES = ['.checkpoints/', 'exports/', 'node_modules/'];
const SNAPSHOTS_DIR = path.join('.checkpoints', 'snapshots');

const HELP = [
  'write-in-git checkpoints',
  '',
  'Usage:',
  '  npm run save "<label>"              commit a checkpoint (notes from LOG.md)',
  '  npm run new <slug> ["Title"]        scaffold projects/<slug>/',
  '  npm run list [slug]                 checkpoint history',
  '  npm run show <id>                   export a checkpoint to .checkpoints/<id>/',
  '  npm run diff <id>                   word + text diff since a checkpoint',
  '  npm run restore <id> <file>         bring one file back from a checkpoint',
  '  npm run stats                       word-count progress over time',
  '  npm run update                      check or apply WIG template updates',
  '  npm run about                       refresh ABOUT-PROJECTS.md project index',
  '  npm run export <slug> [-- --out f]  print projects/<slug>/final/ to PDF',
  '  npm run snapshot "<name>"           save a snapshot of current project Markdown',
  '  npm run snapshot:list               list saved snapshots',
  '  npm run snapshot:restore "<name>"   copy a snapshot back into projects/',
  '  npm run snapshot:drop "<name>"      delete a saved snapshot',
  '',
  'The full CLI form works too: node bin/checkpoint.js <command> [args].',
  'Checkpoint ids are the numbers shown by "npm run list" (1, 2, 3, …).',
  'Describe what you are changing under "## Pending" in LOG.md before saving.',
  'PDF: needs Chrome, Edge, or Chromium; set CHROME_PATH if it is not found.',
].join('\n');

function parseId(value) {
  const id = Number(String(value ?? '').replace(/^#/, ''));
  if (!Number.isInteger(id) || id < 1) {
    throw new Error(`Expected a checkpoint id, got: ${value ?? '(nothing)'}`);
  }
  return id;
}

function parseFlags(args, { values = [] } = {}) {
  const positional = [];
  const flags = {};

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (!arg.startsWith('--')) {
      positional.push(arg);
      continue;
    }

    const [name, inline] = arg.slice(2).split('=');
    if (values.includes(name)) {
      const value = inline ?? args[index + 1];
      if (value === undefined) throw new Error(`Missing value for --${name}`);
      flags[name] = value;
      if (inline === undefined) index += 1;
    } else {
      flags[name] = inline ?? true;
    }
  }

  return { positional, flags };
}

function renderTemplate(text, vars) {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? '');
}

function ensureSetup(root) {
  const ignorePath = path.join(root, '.gitignore');
  const existing = fs.existsSync(ignorePath) ? fs.readFileSync(ignorePath, 'utf8') : '';
  const lines = existing.split(/\r?\n/).map((line) => line.trim());
  const missing = IGNORED_ENTRIES.filter((entry) => !lines.includes(entry));

  if (missing.length) {
    const prefix = existing.trim() ? `${existing.trimEnd()}\n\n` : '';
    fs.writeFileSync(ignorePath, `${prefix}# checkpoint scratch space\n${missing.join('\n')}\n`);
  }

  const logPath = path.join(root, 'LOG.md');
  if (!fs.existsSync(logPath)) fs.writeFileSync(logPath, log.PREAMBLE);

  const aboutPath = path.join(root, projects.ABOUT_FILE);
  if (!fs.existsSync(aboutPath)) fs.writeFileSync(aboutPath, projects.ABOUT_PREAMBLE);
  projects.updateAboutProjects(root);
}

function snapshotFiles(root) {
  return ['checkpoints.json', 'CHECKPOINTS.md', 'LOG.md', 'ABOUT-PROJECTS.md', '.gitignore'].map((relative) => {
    const full = path.join(root, relative);
    return { relative, text: fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null };
  });
}

function restoreSnapshot(root, snapshot) {
  for (const { relative, text } of snapshot) {
    const full = path.join(root, relative);
    if (text === null) fs.rmSync(full, { force: true });
    else fs.writeFileSync(full, text);
  }
}

function repoRelativePath(root, target) {
  const absolute = path.resolve(root, target);
  const relative = path.relative(root, absolute);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Path is outside the repository: ${target}`);
  }
  return relative.split(path.sep).join('/');
}

function cmdNew(args) {
  const root = git.root();
  const slugArg = args[0];
  if (!slugArg) throw new Error('Usage: checkpoint new <slug> ["Title"]');

  const slug = slugify(slugArg);
  const title = args.slice(1).join(' ').trim() || slugArg.trim();
  const projectDir = path.join(root, 'projects', slug);
  if (fs.existsSync(projectDir)) throw new Error(`projects/${slug} already exists.`);

  const vars = { title, slug, date: today() };
  const files = [
    ['README.md', 'README.md'],
    ['outline.md', 'outline.md'],
    ['draft.md', path.join('drafts', 'main.md')],
    ['notes.md', path.join('notes', 'notes.md')],
  ];

  for (const [template, destination] of files) {
    const content = renderTemplate(fs.readFileSync(path.join(TEMPLATE_DIR, template), 'utf8'), vars);
    const target = path.join(projectDir, destination);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }

  fs.mkdirSync(path.join(projectDir, 'final'), { recursive: true });
  fs.writeFileSync(path.join(projectDir, 'final', '.gitkeep'), '');
  ensureSetup(root);

  console.log(`${green('✓')} Created projects/${slug}/ (${title})`);
  console.log(dim('  Next: write, add notes under "## Pending" in LOG.md, then save a checkpoint.'));
}

function cmdSave(args) {
  const label = args.join(' ').trim();
  if (!label) throw new Error('Usage: checkpoint save "<what changed>"');

  const root = git.root();
  ensureSetup(root);

  if (!git.statusPorcelain(root)) {
    console.log(yellow('Nothing to checkpoint — the working tree is clean.'));
    return;
  }

  const entries = store.load(root);
  const previous = entries[entries.length - 1] ?? null;
  const id = (previous?.id ?? 0) + 1;
  const notes = log.readPending(root);
  const { files: current, total } = projects.wordStats(root);

  const files = {};
  for (const [file, words] of Object.entries(current)) {
    const before = previous?.files?.[file]?.words ?? 0;
    files[file] = { words, delta: words - before };
  }
  for (const [file, info] of Object.entries(previous?.files ?? {})) {
    if (!(file in current)) files[file] = { words: 0, delta: -info.words };
  }

  const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
  const totalWords = total;
  const wordDelta = totalWords - (previous?.totalWords ?? 0);
  const entry = { id, date: today(), label, notes, totalWords, wordDelta, files: sortedFiles };

  const changedFiles = Object.values(sortedFiles).filter((file) => file.delta !== 0).length;
  const summary = [
    `Files: ${changedFiles} changed · ${signed(wordDelta)} words`,
    `Total: ${num(totalWords)} words`,
  ].join('\n');
  const message = [`checkpoint: [${id}] ${label}`, notes, summary].filter(Boolean).join('\n\n');

  const snapshot = snapshotFiles(root);
  try {
    entries.push(entry);
    store.save(root, entries);
    store.writeTimeline(root, entries);
    log.appendEntry(root, entry);
    git.addAll(root);
    git.commit(root, message);
  } catch (error) {
    restoreSnapshot(root, snapshot);
    git.execGit(['reset', '-q'], { cwd: root, allowFail: true });
    throw error;
  }

  const hash = git.shortHead(root);
  console.log(`${green('✓')} Checkpoint #${id} saved ${dim(`(${hash})`)} — ${label}`);
  console.log(`  ${num(totalWords)} words (${signed(wordDelta)}) · ${changedFiles} file${changedFiles === 1 ? '' : 's'} changed`);
  if (!notes) {
    console.log(dim('  Tip: describe what you changed under "## Pending" in LOG.md before saving.'));
  }
}

function cmdList(args) {
  const root = git.root();
  let entries = store.load(root);

  if (args[0]) {
    const prefix = `projects/${slugify(args[0])}/`;
    entries = entries.filter((entry) => Object.keys(entry.files).some((file) => file.startsWith(prefix)));
  }

  if (!entries.length) {
    console.log(yellow('No checkpoints yet.'));
    return;
  }

  const rows = entries.map((entry) => [
    `#${entry.id}`,
    entry.date,
    truncate(entry.label, 42),
    num(entry.totalWords),
    signed(entry.wordDelta),
    String(Object.values(entry.files).filter((file) => file.delta !== 0).length),
  ]);

  console.log(table(['#', 'Date', 'Checkpoint', 'Words', 'Δ', 'Files'], rows));
}

function cmdShow(args) {
  const id = parseId(args[0]);
  const root = git.root();
  const commit = git.findCommit(root, id);
  if (!commit) throw new Error(`Checkpoint #${id} not found in git history.`);

  ensureSetup(root);
  const outDir = path.join(root, '.checkpoints', String(id));
  fs.rmSync(outDir, { recursive: true, force: true });

  const files = git.filesAt(root, commit)
    .filter((file) => file.startsWith('projects/') && projects.MD.test(file));

  for (const file of files) {
    const target = path.join(outDir, ...file.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, git.fileAt(root, commit, file) ?? '');
  }

  console.log(`${green('✓')} Checkpoint #${id} exported to .checkpoints/${id}/`);
  console.log(dim(`  ${files.length} markdown file${files.length === 1 ? '' : 's'} — read-only copy, your working tree is untouched.`));
}

function cmdDiff(args) {
  const id = parseId(args[0]);
  const root = git.root();
  const commit = git.findCommit(root, id);
  if (!commit) throw new Error(`Checkpoint #${id} not found in git history.`);

  const entry = store.load(root).find((item) => item.id === id);
  const { files: current, total } = projects.wordStats(root);
  const previous = entry?.files ?? {};
  const paths = [...new Set([...Object.keys(previous), ...Object.keys(current)])].sort();

  const rows = [];
  for (const file of paths) {
    const before = previous[file]?.words ?? 0;
    const after = current[file] ?? 0;
    if (before !== after) rows.push([truncate(file, 52), num(before), num(after), signed(after - before)]);
  }

  console.log(bold(`Word changes since checkpoint #${id}`));
  console.log(rows.length ? table(['File', 'Before', 'Now', 'Δ'], rows) : dim('  No word-count changes.'));
  console.log('');

  const previousTotal = entry?.totalWords ?? 0;
  console.log(`Total: ${num(previousTotal)} → ${num(total)} words (${signed(total - previousTotal)})`);

  console.log('', bold('Text diff'));
  const stat = git.diff(root, commit, ['--stat']);
  console.log(stat || dim('  No differences in tracked files.'));
  const full = stat ? git.diff(root, commit) : '';
  if (full) console.log(`\n${full}`);
}

function cmdRestore(args) {
  const id = parseId(args[0]);
  const target = args.slice(1).join(' ').trim();
  if (!target) throw new Error('Usage: checkpoint restore <id> <path/to/file>');

  const root = git.root();
  const commit = git.findCommit(root, id);
  if (!commit) throw new Error(`Checkpoint #${id} not found in git history.`);

  const relative = repoRelativePath(root, target);
  const content = git.fileAt(root, commit, relative);
  if (content === null) throw new Error(`${relative} does not exist in checkpoint #${id}.`);

  const destination = path.join(root, ...relative.split('/'));
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, content);

  console.log(`${green('✓')} Restored ${relative} from checkpoint #${id}.`);
  console.log(dim('  Review it, then save a new checkpoint if you want to keep it.'));
}

function cmdUpdate(args) {
  const { flags } = parseFlags(args, { values: ['remote'] });
  const root = git.root();
  const remoteOverride = flags.remote;
  const apply = flags.apply === true || flags.yes === true;
  const noBackup = flags['no-backup'] === true;

  const info = update.checkUpdate(root, remoteOverride);

  console.log(bold('WIG update check'));
  console.log(`  Remote: ${info.remote}`);
  console.log(`  Current: ${info.localVersion || '?'} (${info.localHash.slice(0, 12)})`);
  console.log(`  Latest:  ${info.remoteVersion || '?'} (${info.remoteHash.slice(0, 12)})`);

  if (info.upToDate) {
    console.log(green('  Local is up to date or ahead of the remote.'));
    return;
  }

  console.log(yellow(`  ${info.changed.length} system file${info.changed.length === 1 ? '' : 's'} would change.`));
  for (const file of info.changed) console.log(dim(`    ${file}`));

  if (!apply) {
    console.log('');
    console.log(dim('Run `npm run update -- --apply` to apply this update.'));
    console.log(dim('Use `--no-backup` to skip creating a backup branch.'));
    return;
  }

  const result = update.applyUpdate(root, { remote: info.remote, noBackup });
  console.log('');
  console.log(`${green('✓')} Updated WIG system files.`);
  if (result.backup) console.log(dim(`  Backup branch: ${result.backup}`));
  console.log(dim('  Review with `git diff --cached`, then commit normally.'));
}

function cmdStats() {
  const root = git.root();
  const entries = store.load(root);
  if (!entries.length) {
    console.log(yellow('No checkpoints yet.'));
    return;
  }

  const max = Math.max(...entries.map((entry) => entry.totalWords), 1);
  const rows = entries.map((entry) => {
    const width = Math.max(1, Math.round((entry.totalWords / max) * 24));
    return [
      `#${entry.id}`,
      entry.date,
      truncate(entry.label, 30),
      '█'.repeat(width).padEnd(24),
      num(entry.totalWords),
      signed(entry.wordDelta),
    ];
  });

  console.log(table(['#', 'Date', 'Checkpoint', 'Progress', 'Words', 'Δ'], rows));
}

function cmdExport(args) {
  const { positional, flags } = parseFlags(args, { values: ['out'] });
  const slugArg = positional[0];
  if (!slugArg) throw new Error('Usage: checkpoint export <slug> [--out <file.pdf>]');

  const root = git.root();
  ensureSetup(root);
  const result = exportProjectPdf({
    root,
    slug: slugify(slugArg),
    outPath: flags.out ? path.resolve(root, flags.out) : null,
  });

  const size = Math.max(1, Math.round(fs.statSync(result.output).size / 1024));
  console.log(`${green('✓')} Exported ${result.files.length} file${result.files.length === 1 ? '' : 's'} to ${path.relative(root, result.output)} (${size} KB)`);
  console.log(dim(`  ${result.title} · printed with ${path.basename(result.browser)}`));
}

function snapshotFolder(root, slug) {
  return path.join(root, SNAPSHOTS_DIR, slug);
}

function snapshotStamp(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function listSnapshots(root) {
  const base = path.join(root, SNAPSHOTS_DIR);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => {
      const dir = path.join(base, entry.name);
      const files = projects.walkMarkdown(dir);
      const stat = fs.statSync(dir);
      return { name: entry.name, files: files.length, date: snapshotStamp(stat.mtime) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function snapshotSave(args) {
  const name = args.join(' ').trim();
  if (!name) throw new Error('Usage: checkpoint snapshot "<name>"');
  const root = git.root();
  const slug = slugify(name);
  const outDir = snapshotFolder(root, slug);
  if (fs.existsSync(outDir)) {
    throw new Error(`Snapshot "${slug}" already exists. Drop it first or pick another name.`);
  }

  const files = projects.walkMarkdown(path.join(root, 'projects'));
  if (!files.length) {
    console.log(yellow('Nothing to snapshot — no Markdown files under projects/.'));
    return;
  }

  for (const absolute of files) {
    const target = path.join(outDir, path.relative(root, absolute));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(absolute, target);
  }

  console.log(`${green('✓')} Saved snapshot "${slug}" to .checkpoints/snapshots/${slug}/ (${files.length} file${files.length === 1 ? '' : 's'}).`);
  console.log(dim(`  Your working files are unchanged. Restore with: npm run snapshot:restore "${slug}"`));
}

function snapshotList() {
  const root = git.root();
  const snapshots = listSnapshots(root);
  if (!snapshots.length) {
    console.log(yellow('No snapshots yet.'));
    return;
  }
  const rows = snapshots.map((snapshot) => [snapshot.name, snapshot.date, String(snapshot.files)]);
  console.log(table(['Snapshot', 'Saved', 'Files'], rows));
}

function snapshotRestore(args) {
  const name = args.join(' ').trim();
  if (!name) throw new Error('Usage: checkpoint snapshot restore "<name>"');
  const root = git.root();
  const slug = slugify(name);
  const dir = snapshotFolder(root, slug);
  if (!fs.existsSync(dir)) {
    const available = listSnapshots(root).map((snapshot) => snapshot.name);
    throw new Error(`Snapshot "${slug}" not found.${available.length ? ` Available: ${available.join(', ')}` : ' No snapshots yet.'}`);
  }

  const files = projects.walkMarkdown(dir);
  if (!files.length) throw new Error(`Snapshot "${slug}" has no Markdown files.`);
  for (const absolute of files) {
    const target = path.join(root, path.relative(dir, absolute));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(absolute, target);
  }

  console.log(`${green('✓')} Restored snapshot "${slug}" — ${files.length} file${files.length === 1 ? '' : 's'} copied into projects/.`);
  console.log(dim('  Review it, then save a new checkpoint if you want to keep it.'));
}

function snapshotDrop(args) {
  const name = args.join(' ').trim();
  if (!name) throw new Error('Usage: checkpoint snapshot drop "<name>"');
  const root = git.root();
  const slug = slugify(name);
  const dir = snapshotFolder(root, slug);
  if (!fs.existsSync(dir)) {
    const available = listSnapshots(root).map((snapshot) => snapshot.name);
    throw new Error(`Snapshot "${slug}" not found.${available.length ? ` Available: ${available.join(', ')}` : ' No snapshots yet.'}`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${green('✓')} Dropped snapshot "${slug}".`);
}

function cmdSnapshot(args) {
  const [subcommand, ...rest] = args;
  if (subcommand === 'list') {
    snapshotList();
  } else if (subcommand === 'restore') {
    snapshotRestore(rest);
  } else if (subcommand === 'drop') {
    snapshotDrop(rest);
  } else {
    snapshotSave(args);
  }
}

function main() {
  const [command, ...args] = process.argv.slice(2);

  try {
    switch (command) {
      case 'new':
        cmdNew(args);
        break;
      case 'save':
        cmdSave(args);
        break;
      case 'list':
        cmdList(args);
        break;
      case 'show':
        cmdShow(args);
        break;
      case 'diff':
        cmdDiff(args);
        break;
      case 'restore':
        cmdRestore(args);
        break;
      case 'about':
      case 'about-projects':
      case 'projects':
        projects.updateAboutProjects(git.root());
        console.log(`${green('✓')} Updated ${projects.ABOUT_FILE}`);
        break;
      case 'update':
        cmdUpdate(args);
        break;
      case 'stats':
        cmdStats();
        break;
      case 'export':
        cmdExport(args);
        break;
      case 'snapshot':
        cmdSnapshot(args);
        break;
      case undefined:
      case 'help':
      case '--help':
      case '-h':
        console.log(HELP);
        break;
      default:
        console.error(red(`Unknown command: ${command}`));
        console.log(HELP);
        process.exitCode = 1;
    }
  } catch (error) {
    console.error(red('Error: ') + (error?.message ?? String(error)));
    process.exitCode = 1;
  }
}

main();
