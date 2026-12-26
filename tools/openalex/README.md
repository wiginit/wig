# openalex

A **research discovery, brainstorming, and literature-reading tool** powered by
the [OpenAlex API](https://openalex.org/) (`scripts/oa.mjs`), designed for
**User + AI + OpenAlex** collaboration in WIG.

Research is **project-optional**: you can explore fields, brainstorm angles,
curate section topics and paper lists, check claims, or read papers before any
project exists — or use it mid-project inside `projects/<slug>/`. Creating a
writing project is a separate handoff step, only when you decide to write.

> **Tool, not a writing project:** Do not edit files in `tools/openalex/`
> during normal research or writing tasks, and never draft prose here. Only
> update this folder when updating the tool or its guides.

## Setup

Provide your OpenAlex API key using either:

1. Environment variable: `OPENALEX_API_KEY`
2. Local file: copy [api-example.txt](api-example.txt) to
   `tools/openalex/api.txt` (gitignored — never commit or print it) and replace
   the placeholder with your key.

## How it fits together

The full guide in [guides/WORKFLOWS.md](guides/WORKFLOWS.md) uses two layers:

- **5 reusable building blocks:** Explore → Curate (section topics + papers) →
  Read & Discuss → Package (readable outputs) → Project Handoff *(separate step)*.
- **10 scenario playbooks:** Open exploration, brainstorming/gap-finding,
  starter-pack curation, seed-paper snowballing, mid-project section drafting,
  claim/counter-view checks, single-paper reading companion, reading-list
  auditing, quick lookups, and turning research into writing project(s).

## Quick commands

Run with Node.js (zero dependencies, uses built-in `fetch`):

```bash
node tools/openalex/scripts/oa.mjs budget
node tools/openalex/scripts/oa.mjs topics "autonomous scientific discovery"
node tools/openalex/scripts/oa.mjs search "mechanistic interpretability" --year ">2022" --oa --limit 10
node tools/openalex/scripts/oa.mjs semantic "your research idea or paragraph" --oa
node tools/openalex/scripts/oa.mjs work W2741809807
node tools/openalex/scripts/oa.mjs snowball W2741809807 --dir forward --limit 15
node tools/openalex/scripts/oa.mjs trends "T10129" --by year
```

## Guides & outputs

- **[guides/WORKFLOWS.md](guides/WORKFLOWS.md)**: User/AI/OpenAlex roles, 5
  building blocks, 10 scenario playbooks, `tmp/` lifecycle, and compact output
  rules (tables for lists, 3-line cards for shortlists, metadata sheets for
  `work` — never raw JSON dumps).
- **[guides/API-COOKBOOK.md](guides/API-COOKBOOK.md)**: Credit costs, `select=`
  field projections, `abstract_inverted_index` reconstruction, phase/query
  mapping, and verified query patterns.
- **Where outputs go:**
  - **Chat only:** Small lookups, `topics`/`trends`, quick fact-checks.
  - **`tools/openalex/tmp/` (gitignored):** Ephemeral staging for large
    multi-query pools, deduplication, and pre-project drafts (see
    [tmp/README.md](tmp/README.md)).
  - **`projects/<slug>/notes/`:** Kept reading lists, query logs, brainstorms,
    and paper sheets — saved into an existing project or a new one created via
    the separate Project Handoff step.
