# Temporary scratch inputs (`tmp/`)

Place ephemeral GGWP workspace JSON exports here for reading.

- All files in this directory except `README.md` are gitignored (`tools/*/tmp/*`)
  and are never committed in checkpoints.
- If a payload or extracted summary is worth keeping, save it in the relevant
  writing project under `projects/<slug>/notes/` and refer to
  `tools/gg-workspace/guides/JSON-TELEMETRY.md` for how to read it.
