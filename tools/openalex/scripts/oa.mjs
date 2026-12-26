#!/usr/bin/env node
/**
 * Zero-dependency Node.js CLI helper for querying the OpenAlex API.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'https://api.openalex.org';
const DEFAULT_SELECT = [
  'id',
  'doi',
  'title',
  'publication_year',
  'cited_by_count',
  'type',
  'open_access',
  'best_oa_location',
  'primary_location',
  'primary_topic',
  'authorships',
  'abstract_inverted_index',
].join(',');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOOL_ROOT = path.resolve(__dirname, '..');
const API_KEY_FILE = path.join(TOOL_ROOT, 'api.txt');

function redactKey(text) {
  return String(text).replace(/(api_key=)[^&\s]+/g, '$1REDACTED');
}

function loadApiKey() {
  const envKey = (process.env.OPENALEX_API_KEY || '').trim();
  if (envKey) return envKey;
  if (fs.existsSync(API_KEY_FILE)) {
    const lines = fs
      .readFileSync(API_KEY_FILE, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    const fileKey = lines[0] || '';
    if (fileKey && fileKey !== 'your-openalex-api-key-here') return fileKey;
  }
  throw new Error(
    `Missing OpenAlex API key. Set OPENALEX_API_KEY or copy api-example.txt to ${API_KEY_FILE} with your real key.`
  );
}

async function requestJson(endpointPath, params = {}) {
  const apiKey = loadApiKey();
  const url = new URL(`${BASE_URL}${endpointPath}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  url.searchParams.set('api_key', apiKey);

  const response = await fetch(url, {
    headers: { 'User-Agent': 'wig-openalex-tool/0.1 (mailto:unknown@example.com)' },
    signal: AbortSignal.timeout(30_000),
  });

  const rateHeaders = {};
  for (const [key, value] of response.headers.entries()) {
    if (key.toLowerCase().startsWith('x-ratelimit-')) {
      rateHeaders[key] = value;
    }
  }

  if (!response.ok) {
    const body = (await response.text()).slice(0, 400);
    throw new Error(
      `HTTP ${response.status} from ${redactKey(url.toString())}: ${redactKey(body)}`
    );
  }

  return { data: await response.json(), headers: rateHeaders };
}

function reconstructAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const pairs = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      pairs.push([pos, word]);
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  return pairs.map(([, word]) => word).join(' ');
}

function shortId(openalexUrl) {
  if (!openalexUrl) return '';
  return openalexUrl.replace(/\/+$/, '').split('/').pop() || '';
}

function oaPdfUrl(work) {
  return work?.best_oa_location?.pdf_url || work?.open_access?.oa_url || '';
}

function formatAuthors(authorships, limit = 3) {
  if (!Array.isArray(authorships) || authorships.length === 0) return 'Unknown authors';
  const names = authorships
    .map((entry) => entry?.author?.display_name?.trim())
    .filter(Boolean);
  if (names.length === 0) return 'Unknown authors';
  if (names.length > limit) return `${names.slice(0, limit).join(', ')} et al.`;
  return names.join(', ');
}

function printWorkSummary(work, index = null, fullAbstract = false) {
  const wid = shortId(work.id);
  const title = work.title || '(untitled)';
  const year = work.publication_year || '?';
  const cites = work.cited_by_count ?? 0;
  const doi = work.doi || '';
  const pdf = oaPdfUrl(work);
  const topic = work?.primary_topic?.display_name || '';
  const venue = work?.primary_location?.source?.display_name || '';
  const authors = formatAuthors(work.authorships);

  const prefix = index !== null ? `[${index}] ` : '';
  console.log(`${prefix}${title} (${year}) — ${wid} | ${cites} citations`);

  const metaParts = [`Authors: ${authors}`];
  if (venue) metaParts.push(`Venue: ${venue}`);
  if (topic) metaParts.push(`Topic: ${topic}`);
  console.log(`    ${metaParts.join(' | ')}`);

  const linkParts = [`OpenAlex: https://openalex.org/${wid}`];
  if (doi) linkParts.push(`DOI: ${doi}`);
  linkParts.push(pdf ? `OA PDF: ${pdf}` : 'OA PDF: none');
  console.log(`    ${linkParts.join(' | ')}`);

  let abstract = reconstructAbstract(work.abstract_inverted_index);
  if (abstract) {
    if (!fullAbstract && abstract.length > 360) {
      abstract = `${abstract.slice(0, 357).trimEnd()}...`;
    }
    console.log(`    Abstract: ${abstract}`);
  } else {
    console.log('    Abstract: (not available in OpenAlex)');
  }
  console.log();
}

function normalizeYearFilter(yearArg) {
  if (!yearArg) return null;
  const cleaned = yearArg.trim();
  if (/^(<=|>=|<|>)?\d{4}(-\d{4})?$/.test(cleaned)) {
    return `publication_year:${cleaned}`;
  }
  throw new Error(`Invalid --year filter: "${yearArg}" (expected e.g. 2024, >2022, 2020-2024)`);
}

function normalizeWorkId(target) {
  const cleaned = target.trim();
  if (cleaned.startsWith('https://openalex.org/') || cleaned.startsWith('http://openalex.org/')) {
    return shortId(cleaned);
  }
  if (cleaned.startsWith('10.')) {
    return `https://doi.org/${cleaned}`;
  }
  return cleaned;
}

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      positional.push(token);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (key === 'oa') {
      flags.oa = true;
    } else if (next !== undefined && !next.startsWith('--')) {
      flags[key] = next;
      i += 1;
    } else {
      flags[key] = true;
    }
  }
  return { positional, flags };
}

async function cmdBudget() {
  const { data, headers } = await requestJson('/rate-limit');
  if (data) console.log(JSON.stringify(data, null, 2));
  if (Object.keys(headers).length > 0) {
    console.log('Headers:', JSON.stringify(headers, null, 2));
  }
}

async function cmdTopics(positional, flags) {
  const query = positional[0];
  if (!query) throw new Error('Usage: oa.mjs topics "<query>" [--limit 10]');
  const limit = Math.min(Math.max(Number.parseInt(flags.limit || '10', 10) || 10, 1), 100);
  const { data } = await requestJson('/topics', { search: query, per_page: limit });
  const results = data.results || [];
  if (results.length === 0) {
    console.log('No topics found.');
    return;
  }
  results.forEach((topic, idx) => {
    const tid = shortId(topic.id);
    const count = (topic.works_count ?? 0).toLocaleString('en-US');
    const field = topic?.field?.display_name || '';
    const subfield = topic?.subfield?.display_name || '';
    console.log(`[${idx + 1}] ${tid} — ${topic.display_name || ''} (${count} works) [${field} > ${subfield}]`);
  });
}

async function cmdSearch(positional, flags) {
  const query = positional[0];
  if (!query) {
    throw new Error('Usage: oa.mjs search "<query>" [--year >2022] [--oa] [--topic T...] [--sort cites|recent|rel] [--limit 15]');
  }
  const filters = [];
  const yearFilter = normalizeYearFilter(flags.year);
  if (yearFilter) filters.push(yearFilter);
  if (flags.oa) filters.push('is_oa:true');
  if (flags.topic) filters.push(`primary_topic.id:${flags.topic}`);

  const sortMap = {
    cites: 'cited_by_count:desc',
    recent: 'publication_year:desc',
    rel: 'relevance_score:desc',
  };
  const sortKey = flags.sort || 'cites';
  if (!sortMap[sortKey]) throw new Error(`Invalid --sort "${sortKey}" (cites|recent|rel)`);

  const limit = Math.min(Math.max(Number.parseInt(flags.limit || '15', 10) || 15, 1), 100);
  const params = {
    search: query,
    per_page: limit,
    select: DEFAULT_SELECT,
    sort: sortMap[sortKey],
  };
  if (filters.length > 0) params.filter = filters.join(',');

  const { data } = await requestJson('/works', params);
  const results = data.results || [];
  const total = (data?.meta?.count ?? results.length).toLocaleString('en-US');
  console.log(`Found ${total} works (showing ${results.length}):\n`);
  results.forEach((work, idx) => printWorkSummary(work, idx + 1));
}

async function cmdSemantic(positional, flags) {
  const query = positional[0];
  if (!query) throw new Error('Usage: oa.mjs semantic "<paragraph>" [--year >2021] [--oa] [--limit 15]');
  const filters = [];
  const yearFilter = normalizeYearFilter(flags.year);
  if (yearFilter) filters.push(yearFilter);
  if (flags.oa) filters.push('is_oa:true');

  const limit = Math.min(Math.max(Number.parseInt(flags.limit || '15', 10) || 15, 1), 50);
  const params = {
    'search.semantic': query.slice(0, 2000),
    per_page: limit,
    select: DEFAULT_SELECT,
  };
  if (filters.length > 0) params.filter = filters.join(',');

  const { data } = await requestJson('/works', params);
  const results = data.results || [];
  console.log(`Semantic matches (showing ${results.length}):\n`);
  results.forEach((work, idx) => printWorkSummary(work, idx + 1));
}

async function cmdWork(positional) {
  const target = positional[0];
  if (!target) throw new Error('Usage: oa.mjs work <W_ID_or_DOI>');
  const wid = normalizeWorkId(target);
  const { data: work } = await requestJson(`/works/${encodeURIComponent(wid)}`);
  printWorkSummary(work, null, true);
  const refs = work.referenced_works || [];
  console.log(`Referenced works count: ${refs.length}`);
}

async function cmdSnowball(positional, flags) {
  const target = positional[0];
  const dir = flags.dir;
  if (!target || !['forward', 'backward', 'related'].includes(dir)) {
    throw new Error('Usage: oa.mjs snowball <W_ID> --dir forward|backward|related [--limit 20]');
  }
  const wid = shortId(normalizeWorkId(target));
  const limit = Math.min(Math.max(Number.parseInt(flags.limit || '20', 10) || 20, 1), 100);

  if (dir === 'forward') {
    const { data } = await requestJson('/works', {
      filter: `cites:${wid}`,
      sort: 'cited_by_count:desc',
      per_page: limit,
      select: DEFAULT_SELECT,
    });
    const results = data.results || [];
    console.log(`Forward citations of ${wid} (showing ${results.length}):\n`);
    results.forEach((work, idx) => printWorkSummary(work, idx + 1));
    return;
  }

  if (dir === 'related') {
    const { data } = await requestJson('/works', {
      filter: `related_to:${wid}`,
      per_page: limit,
      select: DEFAULT_SELECT,
    });
    const results = data.results || [];
    console.log(`Related works to ${wid} (showing ${results.length}):\n`);
    results.forEach((work, idx) => printWorkSummary(work, idx + 1));
    return;
  }

  const { data: seed } = await requestJson(`/works/${wid}`, {
    select: 'id,title,referenced_works',
  });
  const refIds = (seed.referenced_works || []).map(shortId).filter(Boolean);
  if (refIds.length === 0) {
    console.log(`No referenced_works listed for ${wid}.`);
    return;
  }
  const batch = refIds.slice(0, 100);
  const { data } = await requestJson('/works', {
    filter: `openalex:${batch.join('|')}`,
    sort: 'cited_by_count:desc',
    per_page: limit,
    select: DEFAULT_SELECT,
  });
  const results = data.results || [];
  console.log(`Backward references of ${wid} (top ${results.length} of ${refIds.length} total refs):\n`);
  results.forEach((work, idx) => printWorkSummary(work, idx + 1));
}

async function cmdTrends(positional, flags) {
  const target = positional[0];
  if (!target) throw new Error('Usage: oa.mjs trends "<query_or_T_ID>" [--by year|topic|venue] [--limit 20]');
  const groupMap = {
    year: 'publication_year',
    topic: 'primary_topic.id',
    venue: 'primary_location.source.id',
  };
  const by = flags.by || 'year';
  if (!groupMap[by]) throw new Error(`Invalid --by "${by}" (year|topic|venue)`);

  const limit = Math.min(Math.max(Number.parseInt(flags.limit || '20', 10) || 20, 1), 200);
  const params = { group_by: groupMap[by] };
  if (/^T\d+$/.test(target.trim())) {
    params.filter = `primary_topic.id:${target.trim()}`;
  } else {
    params.search = target.trim();
  }

  const { data } = await requestJson('/works', params);
  const groups = data.group_by || [];
  if (groups.length === 0) {
    console.log('No trend groups returned.');
    return;
  }
  for (const item of groups.slice(0, limit)) {
    const key = item.key_display_name || item.key || '?';
    const count = (item.count ?? 0).toLocaleString('en-US');
    console.log(`${key}: ${count}`);
  }
}

function printHelp() {
  console.log(`OpenAlex CLI helper for WIG

Usage:
  node tools/openalex/scripts/oa.mjs budget
  node tools/openalex/scripts/oa.mjs topics "<query>" [--limit 10]
  node tools/openalex/scripts/oa.mjs search "<query>" [--year >2022] [--oa] [--topic T...] [--sort cites|recent|rel] [--limit 15]
  node tools/openalex/scripts/oa.mjs semantic "<paragraph>" [--year >2021] [--oa] [--limit 15]
  node tools/openalex/scripts/oa.mjs work <W_ID_or_DOI>
  node tools/openalex/scripts/oa.mjs snowball <W_ID> --dir forward|backward|related [--limit 20]
  node tools/openalex/scripts/oa.mjs trends "<query_or_T_ID>" [--by year|topic|venue] [--limit 20]`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }
  const { positional, flags } = parseFlags(rest);
  if (command === 'budget') await cmdBudget();
  else if (command === 'topics') await cmdTopics(positional, flags);
  else if (command === 'search') await cmdSearch(positional, flags);
  else if (command === 'semantic') await cmdSemantic(positional, flags);
  else if (command === 'work') await cmdWork(positional);
  else if (command === 'snowball') await cmdSnowball(positional, flags);
  else if (command === 'trends') await cmdTrends(positional, flags);
  else throw new Error(`Unknown command: ${command}`);
}

main().catch((err) => {
  console.error(`Error: ${redactKey(err.message || String(err))}`);
  process.exit(1);
});
