# Write-In-Git (WIG)

A writing repo where every commit is a readable checkpoint. Plain Markdown and
plain git — plus a tiny zero-dependency CLI that adds labels, intent notes,
word counts, safe snapshots of old drafts, and PDF export for finished work.

No database, no server, no lock-in: `checkpoints.json`, `LOG.md`,
`CHECKPOINTS.md`, and `ABOUT-PROJECTS.md` are the only extra files, and they
are all committed with the draft they describe.

Every CLI command has a short npm script, so `npm run save "rough first section"`
replaces the full `node bin/checkpoint.js save "rough first section"`.

## Start your own writing repo

This repository is a **template**. Use a fresh copy for your actual writing, so
your checkpoint history starts empty.

> **Developing this template?** Use ordinary commit messages for code and docs —
> `feat(...)`, `fix(...)`, `refactor(...)`, `docs(...)` — not `checkpoint: [n]`.
> Checkpoint messages are for writing history. When you change the CLI, templates,
> or docs, bump `version` in `package.json` in the same change.

**Recommended: download it.** On GitHub, choose *Code → Download ZIP*, extract
the folder, and write there. You get all the files with no template history or
remote attached.

**Or clone it, then reset the history:**

```bash
git clone <this-repo-url> my-writing
cd my-writing

# Delete the template history — choose the line for your shell:
rmdir /s /q .git                  # Windows (CMD)
Remove-Item -Recurse -Force .git  # Windows (PowerShell)
rm -rf .git                       # macOS / Linux

git init
npm run save "start my writing repo"
```

Deleting `.git` is what makes it *your* repo. If you keep the cloned history,
your checkpoints pile on top of the template's commits, and `npm run list` and
`npm run stats` will show the template's own history too.

**Clone normally only to develop this template.** If you are changing the CLI,
templates, or docs in this repository, keep `.git` and commit as usual — that
history belongs to the template, not to a writer.

## Quick start (in your fresh copy)

```bash
npm run new my-essay "My Essay"

# write in projects/my-essay/drafts/main.md, then describe the change in
# LOG.md under "## Pending"

npm run save "rough first section"
```

## How a checkpoint works

1. You write what you are about to change under `## Pending` in `LOG.md`.
2. `save` commits all current changes as `checkpoint: [n] label`, putting those
   notes in the commit body and in the checkpoint record.
3. It records per-file word counts in `checkpoints.json`, moves the notes into
   the log's History, and regenerates `CHECKPOINTS.md`.
4. Everything stays local git. Push whenever you like.

## Commands

Every command has an npm script, so `node bin/checkpoint.js save "..."` shortens
to `npm run save "..."`. Arguments pass straight through; put `--` before any
`--flag` so npm does not read it as its own option:

```bash
npm run save "rough first section"
npm run list my-essay
npm run export my-essay -- --out dist/my-essay.pdf
```

The same commands work directly as `node bin/checkpoint.js <command>`.

| npm script | What it does |
| --- | --- |
| `npm run help` | Print the CLI usage summary. |
| `npm run save "<label>"` | Commit a checkpoint; uses notes from `LOG.md`. |
| `npm run new <slug> ["Title"]` | Scaffold `projects/<slug>/` from `templates/project/`. |
| `npm run list [slug]` | Table of checkpoints, optionally filtered to one project. |
| `npm run show <id>` | Export that checkpoint's markdown to `.checkpoints/<id>/` without touching your working tree. |
| `npm run diff <id>` | Word-count changes plus the git text diff since a checkpoint. |
| `npm run restore <id> <file>` | Copy one file from a checkpoint back into your working tree. |
| `npm run stats` | Word-count progress across all checkpoints. |
| `npm run about` | Refresh the project index in `ABOUT-PROJECTS.md`. |
| `npm run update` | Check or apply updates from the WIG template repo (`wiginit/wig`). |
| `npm run export <slug> [-- --out <file>]` | Print every file in `projects/<slug>/final/` to a PDF. |
| `npm run snapshot "<name>"` | Save a local snapshot of current project Markdown to `.checkpoints/snapshots/<name>/`. |
| `npm run snapshot:list` | List saved snapshots. |
| `npm run snapshot:restore "<name>"` | Copy a saved snapshot back into `projects/`. |
| `npm run snapshot:drop "<name>"` | Delete a saved snapshot. |

`npm run checkpoint ...` is a general passthrough to the CLI if you need a
subcommand that has no npm script of its own.

Checkpoint ids are the `#1`, `#2`, … numbers shown by `npm run list` and
`npm run stats`.

### `show` vs `restore`

- `show` is non-destructive: it writes a read-only copy under `.checkpoints/`
  (gitignored), so you can reread an old draft while keeping your current one.
- `restore` overwrites a single working-tree file. Git still holds the
  overwritten version until your next commit, but `show` is safer for browsing.

## Snapshots (saved copies before a checkpoint)

A snapshot is a named local copy of your current `projects/**/*.md` files,
saved under `.checkpoints/snapshots/<name>/` (gitignored). It is not a commit
and it does not change your working files. Names are slugified:
`"Before Rewrite"` becomes `before-rewrite`.

```bash
npm run snapshot "before big change"          # save a copy of current project Markdown
npm run snapshot:list                         # list saved snapshots
npm run snapshot:restore "before big change"  # copy it back into projects/
npm run snapshot:drop "before big change"     # delete the copy
```

- `snapshot` refuses a name that already exists.
- `snapshot:restore` overwrites the files in the snapshot. It does not delete
  files you added after the snapshot.
- Snapshots live in `.checkpoints/`, which is gitignored, so they are local only.

## Layout

```text
projects/<slug>/
  README.md      # what this project is
  outline.md     # structure
  drafts/        # working prose
  notes/         # research, fragments
  final/         # polished output (source for PDF export)
templates/       # scaffold files used by `new`
tools/           # non-writing utilities/readers (excluded from word counts)
  <tool-slug>/
    README.md    # tool overview and usage
    guides/      # schemas, telemetry specs, source endpoints
    tmp/         # ephemeral scratch inputs (contents gitignored)
lib/             # CLI helpers, Markdown renderer, and PDF client
bin/checkpoint.js
package.json     # npm scripts for every command
checkpoints.json # append-only checkpoint record
CHECKPOINTS.md   # generated timeline (nice on GitHub)
LOG.md           # Pending: next change · History: what each checkpoint changed
ABOUT-PROJECTS.md # project index and cross-project guide
.checkpoints/    # show and snapshot copies (gitignored)
exports/         # generated PDFs (gitignored)
```

## Updating the template

`npm run update` compares your repo with the WIG template repository
(`https://github.com/wiginit/wig.git`) by default. Your `origin` remote is
not used, so a writer's own writing repo is never treated as the template.

```bash
npm run update                          # check what would change
npm run update -- --apply               # apply the update
npm run update -- --apply --no-backup   # skip the backup branch
npm run update -- --remote <url>        # check another template instead
```

- It only updates system files: `bin/`, `lib/`, `templates/`, `tools/`,
  `README.md`, `AGENTS.md`, `.gitignore`, `.gitattributes`, and merges
  `package.json`. Custom `tools/<custom>/` folders not in the template are left
  untouched on disk during `git checkout FETCH_HEAD -- tools`.
- It never touches `projects/`, `LOG.md`, `checkpoints.json`, or
  `CHECKPOINTS.md`.
- `--apply` needs a clean working tree, makes a `wig-backup-<timestamp>`
  branch, and leaves the changes staged for you to review and commit.
- It treats the remote as up to date when the remote `package.json` version
  is less than or equal to your local version.

`npm run update` downloads the template on every run, even the dry run. Git
keeps that downloaded commit in `.git/FETCH_HEAD`. If the template adds a new
folder that `update` does not copy, copy it yourself. Put the folder name in
place of `<folder>`:

```bash
git checkout FETCH_HEAD -- <folder>

# example: copy a new tools/ folder
git checkout FETCH_HEAD -- tools
```

## PDF export

`export <slug>` renders every Markdown file in `projects/<slug>/final/` into a
single PDF at `exports/<slug>.pdf` (gitignored). It uses headless Chrome, Edge,
or Chromium; set `CHROME_PATH` if the browser is not found automatically.

Supported Markdown: headings, paragraphs, emphasis, links, images, lists,
blockquotes, fenced code blocks, horizontal rules, and pipe tables. The PDF uses
A4 pages with print-friendly serif typography and starts each source file on a
new page.

```bash
npm run export my-essay
npm run export my-essay -- --out dist/my-essay.pdf
```

## Word counts

Word counts are approximate: fenced code blocks and inline code are ignored,
and Markdown syntax is stripped before counting. They exist to show writing
progress, not to be exact.

## Notes

- The first `save` in a fresh repo commits the scaffolding, log, and manifest
  together as checkpoint `#1`.
- `save` refuses to run when there is nothing to commit.
- The CLI has no dependencies and works anywhere `git` and Node 18+ are
  available.
- PDF export is the only feature that needs an external program (a Chromium
  browser).
