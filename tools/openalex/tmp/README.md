# Temporary scratch inputs (`tmp/`)

Place ephemeral OpenAlex API responses or scratch exports here while working.

- All files in this directory except `README.md` are gitignored (`tools/*/tmp/*`)
  and are never committed in checkpoints.
- Never store `api.txt` here if you want it to persist across cleanups; keep
  `api.txt` at `tools/openalex/api.txt` (also gitignored).
- Store any reading lists, search logs, paper notes, or brainstorms worth
  keeping in the relevant writing project under `projects/<slug>/notes/`.
