# Tools

Non-writing utilities and reader guides live here, outside `projects/`.

- Files in `tools/` are excluded from `wordStats()` and `ABOUT-PROJECTS.md`.
- Each tool lives in `tools/<tool-slug>/` with `README.md`, `guides/`, and a
  gitignored `tmp/` scratch directory (`tools/*/tmp/*`, keeping `README.md`).
- Tools can be used for **pre-project exploration** (in chat or `tmp/`) as well
  as **mid-project work**. Do not create `projects/<slug>/` unless the user asks.
- Store any persistent notes or extracted outputs in the relevant writing
  project under `projects/<slug>/notes/`, not inside `tools/`.

## Available tools

- **[gg-workspace](gg-workspace/README.md)**: Reader tool for interpreting
  exported GGWP workspace JSON payloads (and on-demand Firestore fetches).
- **[openalex](openalex/README.md)**: Research discovery and literature-reading
  tool backed by the OpenAlex API (`scripts/oa.mjs`).
