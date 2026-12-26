# Sources — gg-workspace

> **Note:** Do **not** call or fetch these endpoints automatically. Only access them when the user explicitly instructs you to.

## Endpoints

- **List workspaces:** `https://firestore.googleapis.com/v1/projects/irfanhku/databases/(default)/documents/workspaces/`
- **Fetch a saved workspace:** `https://firestore.googleapis.com/v1/projects/irfanhku/databases/(default)/documents/workspaces/<saved-name-here>`

## How to call (when requested)

Use `curl` to read directly in-memory without saving files into the repository (unless the user explicitly asks to save a snapshot):

```bash
# List available workspaces
curl -sS "https://firestore.googleapis.com/v1/projects/irfanhku/databases/(default)/documents/workspaces/"

# Fetch a specific workspace
curl -sS "https://firestore.googleapis.com/v1/projects/irfanhku/databases/(default)/documents/workspaces/<saved-name-here>"
```

If the endpoint requires authentication, pass a bearer token header:

```bash
curl -sS -H "Authorization: Bearer <TOKEN>" "https://firestore.googleapis.com/v1/projects/irfanhku/databases/(default)/documents/workspaces/<saved-name-here>"
```

## Reading the response

Firestore responses differ slightly from a plain exported GGWP JSON described in [JSON-TELEMETRY.md](JSON-TELEMETRY.md):

- **Firestore REST envelope:** The document is wrapped in `{ name, fields, createTime, updateTime }`, and values inside `fields` are typed (`stringValue`, `integerValue` as a string, `booleanValue`, `arrayValue.values`, `mapValue.fields`). Unwrap those typed wrappers to recover `{ version, columns, panels }`.
- **Extra metadata fields:** Firestore documents may include extra fields such as `savedBy` and `savedAt` (alongside `createTime` / `updateTime`). Use them only as provenance/timestamp context; they are not part of the exported workspace schema.
- **Panel `id`s are not renumbered:** Unlike local exports (which renumber panel `id`s to `"1"`, `"2"`, ...), Firestore keeps the original short alphanumeric `id`s (e.g., `"p02j49"`). Still ignore `id`s for content meaning.

Once unwrapped, interpret the workspace (`columns`, `panels`, emphasis signals, and panel types) using [JSON-TELEMETRY.md](JSON-TELEMETRY.md).
