# Temporary scratch inputs (`tmp/`)

Optional staging buffer for ephemeral OpenAlex working files — **not** required
for small lookups (keep `topics`, `trends`, and single `work` checks in chat).

## When to use `tmp/`

- Multi-query curation or 20+ candidate papers that need deduplication before
  picking a shortlist (keeps chat clean and avoids re-running paid `search` /
  `semantic` calls).
- Pre-project research drafts (section topics, comparison notes, working lists)
  before deciding whether to create a writing project.
- Ephemeral raw JSON (`*-raw.json`) only when doing scripted filtering — delete
  it afterward.

## Naming & hygiene rules

- Prefix files with a short `<session-slug>` so unrelated chats don't collide:
  - `<session>-queries.md` — compact log of commands/filters run
  - `<session>-papers.md` — deduplicated scan table of candidate papers
  - `<session>-draft.md` — working section topics, shortlists, and notes
- Prefer **readable Markdown** (tables and 3-line cards per
  [../guides/WORKFLOWS.md](../guides/WORKFLOWS.md)) over raw JSON dumps.
- All files in this directory except `README.md` are gitignored (`tools/*/tmp/*`)
  and are never committed in checkpoints.
- Never store `api.txt` here; keep it at `tools/openalex/api.txt` (also
  gitignored).
- Promote anything worth keeping into `projects/<slug>/notes/`, then clear the
  finished session files from `tmp/`.
