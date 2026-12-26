# OpenAlex Research & Brainstorming Workflows

Operational guide for AI agents acting as a **Research Discovery Partner, Reading List Curator, and Brainstorming Co-Pilot** inside a WIG repository.

Read [API-COOKBOOK.md](API-COOKBOOK.md) for OpenAlex query syntax and credit rules.

---

## 1. Core Mandate & Truthfulness Rules

1. **Zero Hallucinated Literature:**
   - **NEVER** invent, extrapolate, or cite from memory any paper title, author list, publication year, DOI, OpenAlex ID (`W...`), citation count, journal, or OA PDF link.
   - Every paper recommended or written into `projects/<slug>/notes/` **MUST** come directly from live OpenAlex API responses (or verified user-provided metadata) observed in the current session.
2. **Evidence Distinction:**
   - Clearly distinguish between:
     - **OpenAlex Metadata / Abstract:** Claims grounded in `title`, `abstract_inverted_index`, `primary_topic`, `referenced_works`, or `cited_by_count`.
     - **Full Paper Content:** Claims verified only if an open-access PDF/full text was actually fetched and read.
     - **Agent Synthesis / Brainstorming:** Your own hypotheses, critiques, analogies, or ideas.
   - If a work lacks an abstract (`abstract_inverted_index: null`) or lacks an OA PDF, state that explicitly rather than guessing from the title.
3. **Respect WIG Project Boundaries:**
   - Never edit `tools/openalex/` during normal research or writing tasks.
   - Store all project research files in `projects/<slug>/notes/` (not in `tools/openalex/`), and preserve existing user notes, ratings, checkboxes, and brainstorm entries.
   - Never run `npm run save` or `git commit` unless the user explicitly asks for a checkpoint.

---

## 2. Security & API Cost Rules

1. **Keep the API Key Secret:**
   - Never print, echo, log, commit, or paste `OPENALEX_API_KEY` or the contents of `tools/openalex/api.txt`.
   - Always prefer `node tools/openalex/scripts/oa.mjs ...` over ad-hoc inline commands so key loading, abstract decoding, and URL redaction stay consistent.
2. **Prefer Free & Low-Cost Endpoints:**
   - Use `oa.py work W...` (**free**) for single-paper details, abstracts, and `referenced_works`.
   - Use `filter=` queries (**$0.10 / 1,000 calls**) over `search=` (**$1.00 / 1,000 calls**) once you have Topic IDs (`T...`) or Work IDs (`W...`).
   - Do **not** call the paid Content PDF API (`$10.00 / 1,000 calls`) unless explicitly requested; surface `best_oa_location.pdf_url` or `open_access.oa_url` first.
   - If HTTP `429` occurs, stop retrying and run `oa.py budget` to inspect remaining credits and reset time.

---

## 3. WIG Project File Conventions (`projects/<slug>/notes/`)

When a project is scaffolded with `npm run new <slug> "Title"`, store OpenAlex research artifacts in `projects/<slug>/notes/`:

- **`projects/<slug>/notes/search-log.md`**: Research questions, OpenAlex Topic/Seed IDs, and executed query log.
- **`projects/<slug>/notes/reading-list.md`**: Curated queue using standard status markers and role tags:
  - Statuses: `[ ]` To Read, `[~]` Currently Reading, `[x]` Read, `[-]` Skipped / Out of Scope
  - Role tags: `[Survey]`, `[Foundational]`, `[Recent-SOTA]`, `[Method]`, `[Benchmark]`, `[Contrarian]`, `[Snowball]`
- **`projects/<slug>/notes/brainstorm.md`**: Core themes, open tensions, research gaps, and dated `### YYYY-MM-DD — ...` session logs.
- **`projects/<slug>/notes/W<id>-<short-slug>.md`**: Optional per-paper deep-dive notes.

---

## 4. Standard Agent Workflows

### Workflow 1: Starting a Research Project
1. **Clarify Scope Briefly (if ambiguous):** Ask 1–3 concise questions (goal, desired depth, known seed papers or exclusions).
2. **Map the Landscape First:** Run `oa.py topics "<query>"` and optionally `oa.py trends "<topic_id>" --by year` to size the field.
3. **Propose Scope + Starter Pack:** Present the proposed project slug, scope, and an initial curated shortlist (Workflow 2).
4. **Scaffold Upon Confirmation:** Use `npm run new <slug> "Title"` (if the project does not exist yet), update `projects/<slug>/README.md` / `outline.md`, and seed `projects/<slug>/notes/search-log.md`, `reading-list.md`, and `brainstorm.md`.

### Workflow 2: Finding & Recommending Papers (Balanced Starter Pack)
1. **Read Existing Context:** Check `projects/<slug>/README.md`, `outline.md`, and `projects/<slug>/notes/reading-list.md` to align with goals and **deduplicate** against `[ ]`, `[~]`, `[x]`, and `[-]` entries.
2. **Run a Multi-Angle Search:** Combine foundational (`--sort cites`), surveys, recent OA (`--oa --year >YYYY`), and snowballing (`oa.py snowball W... --dir forward|backward|related`).
3. **Curate 5–7 High-Signal Papers:**
   - **1 Survey / Map Paper**
   - **1–2 Foundational Classics**
   - **2 Recent High-Signal / OA Papers** (prioritizing `best_oa_location.pdf_url`)
   - **1 Contrarian / Cross-Disciplinary / Methodological Wildcard**
4. **Format Cleanly & Log:** Include Title (Year), `W...` ID, citation count, OA PDF status, Role Tag, 1–2 sentence abstract gist, and *Why Recommended*. Record queries in `projects/<slug>/notes/search-log.md` and add approved picks to `projects/<slug>/notes/reading-list.md`.

### Workflow 3: Reading Support & Brainstorming
- **Pre-Reading Primer:** Fetch `oa.py work W...` (**free**) and give the problem tackled, place in the literature, and **2–3 Guiding Questions** to watch for.
- **Post-Reading Debrief:** Unpack methods/assumptions, compare against completed papers in `reading-list.md`, and confirm before marking `[x]` with a **Key Takeaway**.
- **Topic Brainstorming:** Synthesize cross-paper patterns, challenge weak ideas constructively, verify factual claims via OpenAlex, and append dated insights to `projects/<slug>/notes/brainstorm.md`.

### Workflow 4: Communication Style
- Explain *why* a paper is worth reading hours and flag caveats (old benchmark, unverified preprint, low citations because brand-new).
- Keep outputs scannable with Markdown tables/bullets, clickable `https://openalex.org/W...` links, OA PDF links, and `file://` links to project notes.
- End sessions with 2–3 concrete next moves.
