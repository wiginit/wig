# openalex

A **research discovery and literature-reading tool** powered by the
[OpenAlex API](https://openalex.org/) and local Markdown notes, built to support
writing projects under `projects/`.

> **Tool, not a writing project:** Do not edit files in `tools/openalex/`
> during normal writing tasks, and never draft prose here. Only update this
> folder when updating the tool or its guides.

## Setup

Provide your OpenAlex API key using either:

1. Environment variable: `OPENALEX_API_KEY`
2. Local file: copy [api-example.txt](api-example.txt) to
   `tools/openalex/api.txt` (gitignored — never commit or print it) and replace
   the placeholder with your key.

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

- **[guides/API-COOKBOOK.md](guides/API-COOKBOOK.md)**: Credit costs, `select=`
  field projections, `abstract_inverted_index` reconstruction, and verified
  query patterns.
- **[guides/WORKFLOWS.md](guides/WORKFLOWS.md)**: Truthfulness rules, evidence
  distinction, starter-pack heuristic, and WIG-adapted research workflows.
- **Where to save outputs:** Store project reading lists, search logs, paper
  notes, and brainstorms in `projects/<slug>/notes/` (not inside
  `tools/openalex/`). Use `tools/openalex/tmp/` only for ephemeral scratch
  dumps.
