# OpenAlex Research & Brainstorming Workflows

Operational guide for **users and AI agents** working together with the OpenAlex API (`tools/openalex/scripts/oa.mjs`) inside a WIG repository.

This guide is **conversation-first, multi-scenario, and project-optional**: research does not have to start by creating a writing project, and it does not happen only at the beginning of a project. You can use OpenAlex before a project exists, in the middle of drafting, while reading a single PDF, when checking a claim, or to refresh an existing reading list.

Read [API-COOKBOOK.md](API-COOKBOOK.md) for OpenAlex query syntax, credit costs, and verified filter recipes.

---

## 1. How User, AI, and OpenAlex Work Together

| Role | Responsibility |
| --- | --- |
| **User** | Sets curiosity, goals, constraints, and taste; chooses angles/papers; reads full PDFs; reacts to ideas; decides when to conclude, save notes, or create a writing project. |
| **AI Agent** | Clarifies intent; translates questions into OpenAlex queries; deduplicates and filters results; turns noisy API data into readable tables/cards; runs discussion; challenges weak framing; packages outputs; only creates/edits project files when asked. |
| **OpenAlex (`oa.mjs`)** | Grounds every claim in real bibliographic data: topic taxonomies, trend counts, keyword/semantic search, citation graphs, abstracts, OA PDF links, and DOIs. |

### Quick Rule: Research ≠ Project Creation

- Exploring, brainstorming, mapping a field, or checking a claim can happen **entirely in chat** (plus `tools/openalex/tmp/` if results are large).
- Creating a `projects/<slug>/` folder is a **separate handoff step**, done only when the user explicitly asks to turn research into a writing project.
- One research session can produce **0, 1, or multiple** projects — or feed into an existing project's `notes/`.

---

## 2. Core Guardrails & Known `oa.mjs` Limits

### Truthfulness & Evidence Tiers

1. **Zero hallucinated literature:** Never invent, extrapolate, or cite from memory any paper title, author list, publication year, DOI, OpenAlex ID (`W...`), citation count, venue, or OA PDF link. Every paper shown or written to notes must come from live OpenAlex responses (or verified user-provided metadata) in the current session.
2. **Label evidence clearly:**
   - **OpenAlex metadata / abstract:** claims grounded in `title`, reconstructed `abstract_inverted_index`, `primary_topic`, `referenced_works` count, or `cited_by_count`.
   - **Full paper content:** claims verified only after the full OA PDF/text was actually read by the user or fetched and inspected.
   - **AI synthesis / brainstorming:** hypotheses, critiques, analogies, section ideas, or comparisons.
3. **Be explicit about gaps:** If `abstract_inverted_index` is missing or no OA PDF exists, say so plainly — never guess a paper's claims from its title.

### Security, Repo Boundaries & Cost Hygiene

- **Keep the API key secret:** Never print, echo, log, commit, or paste `OPENALEX_API_KEY` or the contents of `tools/openalex/api.txt`. Always prefer `node tools/openalex/scripts/oa.mjs ...` so key loading, abstract decoding, and URL redaction stay consistent.
- **Do not edit `tools/openalex/`** during normal research or writing tasks.
- **Do not create projects (`npm run new`), edit `final/`, or commit/checkpoint (`npm run save` / `git commit`)** unless the user explicitly asks.
- **Respect cost tiers:**
  - `work` (**free**) — use freely for full metadata, full abstract, and `referenced_works` count.
  - `filter=` queries (**$0.10 / 1,000 calls**) — preferred once you have Topic IDs (`T...`) or Work IDs (`W...`).
  - `search` / `semantic` (**$1.00 / 1,000 calls**) — use intentionally for discovery and switch to filters afterward.
  - Paid Content PDF API (**$10.00 / 1,000 calls**) — **do not use** unless explicitly requested; surface `best_oa_location.pdf_url` or `open_access.oa_url` first.
  - On HTTP `429`, stop retrying and run `node tools/openalex/scripts/oa.mjs budget`.

### Practical `oa.mjs` Limits to Know

- **Truncated abstracts in lists:** `search`, `semantic`, and `snowball` truncate abstracts to **360 characters** in stdout. Run `node tools/openalex/scripts/oa.mjs work <W_ID>` (free) before summarizing or critiquing a paper.
- **Backward snowball cap:** `snowball --dir backward` batch-fetches only the **first 100** `referenced_works` (survey papers often have more). Always note the total `referenced_works` count shown in stdout.
- **Filters not yet wrapped as `oa.mjs` flags:** `oa.mjs search` supports `--year`, `--oa`, `--topic T...`, `--sort cites|recent|rel`, and `--limit`. It does *not* yet expose `--type review|article`, `title_and_abstract.search`, `field`/`subfield` filtering, or `--sort` on `semantic`/`snowball --dir related`. Use [API-COOKBOOK.md](API-COOKBOOK.md) via `curl` only if a task truly requires one of those filters (keeping the key redacted).
- **No PDF download or reading:** `oa.mjs` only returns OA URLs. Deep reading requires the user reading the PDF, pasting excerpts, or using another approved reader tool.
- **No built-in dedup or rate-limit headers on search:** `X-RateLimit-*` headers print only during `budget`. The AI handles deduplication by `W...` ID when combining multiple queries.

---

## 3. Layer 1 — Five Reusable Building Blocks

Every research scenario in Section 4 is a combination of these five modular moves. They are **not** a mandatory linear pipeline — mix, repeat, skip, or loop between them as the conversation evolves.

### Move 1: Explore (Map the Landscape)

- **Purpose:** Turn a rough topic, domain, or curiosity into a map of fields, topics, sub-topics, venues, and growth trends.
- **AI acts as:** Cartographer / field guide — broadens or narrows scope, spots adjacent fields, avoids locking in too early.
- **User wants:** To understand what exists, what terminology the literature actually uses, and which 1–3 angles are worth pursuing.
- **OpenAlex calls:**
  - `node tools/openalex/scripts/oa.mjs topics "<query>" --limit 10`
  - `node tools/openalex/scripts/oa.mjs trends "<T_ID or query>" --by year` (and optionally `--by topic` or `--by venue`)
  - Optional light `search` (`--limit 5 --sort cites`) to show anchor examples.
- **Discussion loop:** Ask whether the field matches what the user meant; narrow by angle (theory vs. applied, method vs. evaluation, timeframe, discipline); pick 1–3 angles or Topic IDs.
- **Uses `tmp/`?** Usually **no** (stdout is small — keep it in chat).
- **Output:** Compact topic table + trend takeaway + 2–4 candidate angles to choose from.

### Move 2: Curate (Section Topics & Paper Lists)

- **Purpose:** Break chosen angles into **section topics** (thematic buckets) and assemble balanced, deduplicated paper lists per bucket.
- **AI acts as:** Research librarian / curator — balances classic, survey, recent OA, and contrarian views; deduplicates by `W...` ID; explains *why* each pick earned reading time.
- **User wants:** A manageable shortlist (not 50 links) organized around the aspects or sections they care about.
- **OpenAlex calls:**
  - Foundational classics: `search "<query>" --topic <T_ID> --sort cites --limit 15`
  - Recent OA: `search "<query>" --year ">2022" --oa --sort recent --limit 15` (or `--sort cites`)
  - Paragraph / idea matching: `semantic "<concept or draft paragraph>" --oa --year ">2021" --limit 15`
  - Citation expansion: `snowball <W_ID> --dir forward|backward|related --limit 20`
  - Verify top picks before summarizing: `work <W_ID>` (free).
- **Discussion loop:** User reacts (*"too theoretical"*, *"more 2024+ papers"*, *"drop section 3"*, *"find someone who disagrees with X"*). AI adjusts queries, re-curates, and logs what was run.
- **Uses `tmp/`?** **Yes** when running multiple queries or handling 20+ candidates before a project exists (`tmp/<session>-papers.md`, `tmp/<session>-queries.md`).
- **Output:** Section-topic breakdown + scan table (pool) and 3-line shortlist cards (5–7 picks per angle/starter pack).

### Move 3: Read, Compare & Discuss (Sense-Making)

- **Purpose:** Unpack papers, compare claims and methods, spot tensions/gaps, test hypotheses, and brainstorm new angles.
- **AI acts as:** Critical reading partner / sparring partner — prepares guiding questions, checks claims against abstracts, challenges weak ideas constructively, separates evidence from speculation.
- **User wants:** Deeper understanding, honest critique, clear comparisons across papers, and help forming their own take.
- **OpenAlex calls:**
  - Full abstract & metadata: `work <W_ID_or_DOI>` (**free**)
  - Follow-up citation checks: `snowball <W_ID> --dir forward|backward|related --limit 15`
  - Targeted contrast searches if checking a counter-claim: `search` / `semantic`.
- **Discussion loop:** Pre-reading primer → user reads/reacts → post-reading debrief → cross-paper comparison → open tensions & gaps. Loop back to Move 1 or Move 2 anytime a paper reveals a new term or missing angle.
- **Uses `tmp/`?** **Optional** (`tmp/<session>-W<id>.md` or `tmp/<session>-notes.md` for long multi-paper chats without a project).
- **Output:** Key takeaways, comparison matrix, open questions, emerging thesis/conclusions.

### Move 4: Package (Distill Readable Outputs)

- **Purpose:** Convert messy chat exploration into clean, compact, reusable artifacts without forcing project creation.
- **AI acts as:** Editor / synthesizer — trims fluff, keeps crucial metadata (`W...`, DOI, cites, OA link), checks that every citation was observed in OpenAlex, and states caveats clearly.
- **User wants:** Clean outputs they can immediately read, share, save, or revisit later.
- **OpenAlex calls:** Usually **none** (only `work <W_ID>` if double-checking a DOI/title/citation count).
- **Discussion loop:** Confirm which output format(s) the user wants:
  - Landscape brief / theme map
  - Annotated reading list (by section topic)
  - Paper comparison table
  - Section-topic outline / thesis candidates / brainstorm summary
  - Reproducible query log (`Date | Move | Command/Filter | Hits | Kept`)
- **Uses `tmp/`?** **Reads from `tmp/`** to produce the clean deliverable. Explicitly remind the user that anything left *only* in `tmp/` is gitignored and ephemeral.
- **Output:** Destination choice:
  1. **Stay in chat** (quick/throwaway exploration).
  2. **Save to an existing project** (`projects/<slug>/notes/`).
  3. **Proceed to Move 5** (create new project(s)).

### Move 5: Project Handoff (Separate Process)

- **Purpose:** Turn concluded research into one or more WIG writing projects — **only** when the user decides to commit to writing.
- **AI acts as:** Repo organizer — proposes slug(s), scope, and note layout; confirms before running commands; seeds clean Markdown without bloating word counts.
- **User wants:** A well-structured writing workspace seeded only with what actually matters (can split one research session into multiple projects, or discard unused tangents).
- **OpenAlex calls:** None.
- **Steps (after user confirmation):**
  1. Confirm title, `<slug>`, scope, target section topics, and which papers carry over.
  2. Run `npm run new <slug> "Title"`.
  3. Update `projects/<slug>/README.md` and `outline.md` with the agreed scope and section topics.
  4. Write clean, compact notes into `projects/<slug>/notes/` (Section 7 conventions).
  5. Clear finished scratch files from `tools/openalex/tmp/` if the user confirms nothing else is needed.
  6. **Do not** run `npm run save` unless the user explicitly asks for a checkpoint.
- **Output:** Ready-to-draft `projects/<slug>/` workspace(s) with traceable citations and compact notes.

---

## 4. Layer 2 — Scenario Playbooks (Real Situations)

Pick the playbook that matches **where you are right now**. Each playbook lists the AI's role, what the user wants, what OpenAlex calls to make, the discussion flow, and where outputs go.

### Index: "What are you doing right now?"

| Scenario | Starting point | Moves used | Default output location |
| --- | --- | --- | --- |
| **A. Open exploration** | No project; curious about a broad topic | Explore → Discuss → *(opt)* Curate → Package | Chat / `tmp/` *(Move 5 later if wanted)* |
| **B. Brainstorming & finding a gap** | Vague hunch, competing ideas, or thesis hunt | Explore ⇄ Read & Discuss ⇄ light Curate | Chat / `tmp/`, or existing `brainstorm.md` |
| **C. Building a reading starter pack** | Want section topics + curated papers | Curate → Discuss → Package | `tmp/` or `notes/reading-list.md` |
| **D. Seed paper / DOI deep-dive** | Already have 1 key paper or DOI | `work` → Snowball → Discuss | Chat or `notes/W<id>-*.md` |
| **E. Mid-project: drafting a section** | Inside `projects/<slug>/`, need support for a section | Read project → Curate → Verify (`work`) | `notes/` (`reading-list.md` + `search-log.md`) |
| **F. Mid-project: stuck or fact-checking** | Need to verify a claim or find counter-evidence | Targeted `search`/`semantic` → Challenge → Answer | Chat *(or append to `notes/`)* |
| **G. Single-paper reading companion** | Reading a PDF right now | Primer (`work`) → *user reads* → Debrief | Chat or `notes/W<id>-*.md` + mark `[x]` |
| **H. Refreshing / auditing a reading list** | Existing project feels dated or thin | Read `reading-list.md` → New `search`/`snowball` → Dedup | Update `reading-list.md` & `search-log.md` |
| **I. Quick one-off lookup** | Just need a DOI, cite count, or OA link | Single `work` or tiny `search` | Chat only *(no `tmp/`, no files)* |
| **J. Turning research into writing project(s)** | Conclusions ready in chat or `tmp/` | Confirm scope/split → Project Handoff | New `projects/<slug>/` (0, 1, or many) |

---

### Playbook A — Open Exploration (No Project Yet)

- **When:** The user has a broad curiosity (*"I want to understand X"*) and does not yet know if it will become a writing project.
- **AI acts as:** Field guide & conversation partner — surfaces terminology, sub-fields, and trade-offs without pushing a project scaffold.
- **User wants:** A clear map of the space, what's hot vs. foundational, and help choosing 1–3 angles.
- **OpenAlex calls:** `topics` → `trends --by year` / `--by topic` / `--by venue` → optional light `search --sort cites --limit 5`.
- **Flow:** Clarify goal briefly (1–2 questions if ambiguous) → run `topics` + `trends` → present compact map → discuss angles → optionally loop into Playbook C (Curate) or stop with a chat summary.
- **Outputs:** Chat summary (or `tmp/<session>-map.md` if broad). Never run `npm run new` yet.
- **Example prompt:** *"I'm curious about AI evaluation benchmarks for scientific reasoning. Help me map the field before deciding if I'll write about it."*

### Playbook B — Brainstorming & Finding a Gap

- **When:** The user has a hunch, tension, or half-formed idea — pre-project *or* inside an existing project.
- **AI acts as:** Sparring partner — tests whether the idea is actually novel, finds prior work that supports or refutes it, and surfaces open tensions/angles.
- **User wants:** Stronger framing, sharper questions, and reality checks grounded in real literature.
- **OpenAlex calls:** `semantic "<user's rough idea>" --oa --limit 15` → `search` for contrasting angles → `work <W_ID>` (free) on closest matches.
- **Flow:** Restate the user's idea crisply → run `semantic` + contrast query → compare what already exists vs. what looks thin/contested → debate angles → note caveats (*"OpenAlex metadata doesn't prove a gap doesn't exist — check full texts"*).
- **Outputs:** Dated synthesis in chat, `tmp/<session>-draft.md`, or (if in a project) append to `projects/<slug>/notes/brainstorm.md`.
- **Example prompt:** *"I think most agent benchmarks ignore long-term memory decay. Check OpenAlex for related work and push back on my angle."*

### Playbook C — Building a Reading Starter Pack (Section Topics + Papers)

- **When:** The user wants structured **section topics** paired with a balanced, readable list of papers.
- **AI acts as:** Curator — turns 1–3 chosen angles into thematic sections and picks 5–7 high-signal papers (not a raw dump):
  - **1 Survey / Map paper**
  - **1–2 Foundational classics**
  - **2 Recent high-signal / OA papers** (preferring `best_oa_location.pdf_url`)
  - **1 Contrarian / methodological wildcard**
- **User wants:** A prioritized list showing *why* each paper matters and where it fits.
- **OpenAlex calls:** `search` (`--topic`, `--sort cites` & `--year >YYYY --oa`), `snowball --dir forward|backward|related`, `work <W_ID>` (free) to verify abstracts of finalists.
- **Flow:** Deduplicate against any existing `reading-list.md` → gather candidates into `tmp/<session>-papers.md` if 20+ hits → propose section topics + 3-line shortlist cards → discuss & swap/prune → finalize.
- **Outputs:** Scan pool in `tmp/` (if large) + clean section-topic reading list in chat, `tmp/<session>-draft.md`, or `projects/<slug>/notes/reading-list.md`.
- **Example prompt:** *"Break this angle into 3–4 section topics and give me a balanced starter pack of 6 papers with OA PDFs where possible."*

### Playbook D — Seed Paper / DOI Deep-Dive

- **When:** The user already has a paper title, OpenAlex ID (`W...`), or DOI.
- **AI acts as:** Citation trail guide — maps what the paper builds on, what cited it, and what is algorithmically adjacent.
- **User wants:** Context around one anchor paper (*"where does this sit, and what should I read next?"*).
- **OpenAlex calls:** `work <W_ID_or_DOI>` (**free**) → `snowball <W_ID> --dir backward` (note 100-ref cap) → `snowball <W_ID> --dir forward --limit 15` → `snowball <W_ID> --dir related --limit 15`.
- **Flow:** Summarize the seed from `work` (full abstract) → run chosen snowball direction(s) → present compact scan table + top 3–5 picks explaining *how* they relate (builds on / critiques / extends).
- **Outputs:** Chat summary, `tmp/<session>-W<id>.md`, or `projects/<slug>/notes/W<id>-<short-slug>.md` (only if user wants it kept).
- **Example prompt:** *"Look up DOI 10.xxxx/... and show me its most important follow-up papers and related work."*

### Playbook E — Mid-Project: Drafting or Strengthening a Section

- **When:** The user is already working inside `projects/<slug>/` (`outline.md` / `drafts/`) and needs literature for a specific section.
- **AI acts as:** Contextual research assistant — reads the project files first so queries match the author's voice, thesis, and existing sources without duplicating papers.
- **User wants:** Relevant evidence, citations, or counter-arguments for the *current* section without losing momentum or rewriting prose unasked.
- **OpenAlex calls:** `semantic "<section summary or draft paragraph>" --oa --limit 15` and/or targeted `search` → `work <W_ID>` (free) to verify exact claims from abstracts.
- **Flow:** Read `projects/<slug>/README.md`, `outline.md`, relevant `drafts/*.md`, and `notes/reading-list.md` → query OpenAlex → deduplicate against existing notes → present 3–5 compact cards tailored to that section → confirm before editing `notes/` (and *never* insert unverified claims into `drafts/` or `final/`).
- **Outputs:** Approved entries appended to `projects/<slug>/notes/reading-list.md` and `search-log.md`.
- **Example prompt:** *"Read section 2 of `projects/my-essay/drafts/main.md` and find 3–4 recent papers that support or complicate this argument."*

### Playbook F — Mid-Project: Stuck, Checking a Claim, or Finding Counter-Views

- **When:** A specific assertion feels shaky, or the user wants steelmanned disagreement while writing or thinking.
- **AI acts as:** Fact-checker / devil's advocate — searches neutrally (including opposing terms) and separates what abstracts confirm vs. what remains unverified.
- **User wants:** A fast, honest verdict and 1–3 citations (if any exist) — not a full literature review.
- **OpenAlex calls:** Targeted `search` (neutral + opposing framing) or `semantic` → `work <W_ID>` (free) on best matches.
- **Flow:** Restate the claim being tested → run 1–2 focused queries → summarize: *supported by abstract*, *contested/mixed*, or *not enough evidence in OpenAlex abstracts*.
- **Outputs:** Concise answer in chat (append to `notes/` only if user asks). Usually no `tmp/`.
- **Example prompt:** *"Is it fair to claim X is widely adopted? Check OpenAlex for both supporting and skeptical papers."*

### Playbook G — Single-Paper Reading Companion

- **When:** The user is about to read (or just finished reading) one specific paper.
- **AI acts as:** Tutor / debrief partner — preps context *before* reading, then unpacks assumptions, methods, and links to other papers *after* reading.
- **User wants:** Faster, sharper comprehension and concrete notes worth keeping.
- **OpenAlex calls:** `work <W_ID_or_DOI>` (**free**). No extra calls unless checking a cited reference.
- **Flow:**
  - *Pre-reading primer:* problem tackled, place in literature (from `primary_topic`/refs count/cites), OA PDF status, **2–3 guiding questions**.
  - *User reads the PDF* (or shares excerpts).
  - *Post-reading debrief:* unpack methods/assumptions/limitations, compare with already-read `[x]` papers in `reading-list.md`, confirm **Key Takeaway** before marking `[x]`.
- **Outputs:** Chat debrief; optionally update `projects/<slug>/notes/reading-list.md` (`[x]` / `[~]`) and create/update `notes/W<id>-<short-slug>.md`.
- **Example prompt:** *"Give me a pre-reading primer for W2741809807 with 3 questions to watch for."*

### Playbook H — Refreshing or Auditing an Existing Reading List

- **When:** A project's `reading-list.md` is older, feels lopsided, or misses recent work.
- **AI acts as:** Librarian / auditor — checks coverage balance (surveys, classics, recent OA, contrarians), spots gaps/outdated anchors, and finds newer citing papers.
- **User wants:** To know what's missing or superseded without re-reading everything from scratch.
- **OpenAlex calls:** `search --topic <T_ID> --year ">YYYY" --oa --sort cites` + `snowball <key_W_ID> --dir forward --limit 15`.
- **Flow:** Read `reading-list.md` & `search-log.md` → summarize current balance & gaps → run refresh queries → deduplicate against `[ ]`, `[~]`, `[x]`, `[-]` → propose a small delta (3–5 additions, plus any items worth marking `[-]`).
- **Outputs:** Approved updates to `projects/<slug>/notes/reading-list.md` and `search-log.md` (use `tmp/` only if pooling 20+ new hits).
- **Example prompt:** *"Audit `projects/my-essay/notes/reading-list.md` — check what's missing from 2024 onward and propose up to 5 additions."*

### Playbook I — Quick One-Off Lookup

- **When:** The user just wants a DOI, citation count, publication year, author list, or OA PDF link.
- **AI acts as:** Fast reference tool — minimal prose, verified fields, zero overhead.
- **User wants:** The exact fact in seconds.
- **OpenAlex calls:** One `work <W_ID_or_DOI>` (**free**) or one small `search --limit 5`.
- **Flow:** Query → return a compact 1-line table or 3-line card → stop.
- **Outputs:** Chat only. **No `tmp/`, no project files.**
- **Example prompt:** *"Give me the DOI, citation count, and OA PDF link for 'Attention Is All You Need'."*

### Playbook J — Turning Research Into Writing Project(s) (Handoff)

- **When:** The user has reached conclusions in chat / `tmp/` and wants to start writing in WIG.
- **AI acts as:** Project architect — suggests whether the material is **1 project**, **multiple split projects**, or **belongs inside an existing project**.
- **User wants:** A clean handoff where only the distilled, useful material moves into `projects/<slug>/`.
- **OpenAlex calls:** None (unless verifying a single missing DOI/title before writing).
- **Flow:** Propose slug(s), title, scope, outline section topics, and which papers/notes transfer → get user confirmation → run Move 5 (`npm run new`, populate `README.md`, `outline.md`, `notes/`) → remind user whether to clear `tmp/` → ask if they want a checkpoint (never run `npm run save` unasked).
- **Outputs:** Scaffolded `projects/<slug>/` ready for drafting.
- **Example prompt:** *"Turn sections 1 and 2 from our discussion into a new project called `memory-decay` and keep section 3 out for now."*

---

## 5. Temporary Folder Rules (`tools/openalex/tmp/`)

`tools/openalex/tmp/*` is **gitignored** (except `tmp/README.md`). Treat it as an **optional staging buffer**, not a requirement for every query.

| Situation | Use `tmp/`? | File naming & contents |
| --- | --- | --- |
| Quick lookup, `topics`, `trends`, single `work` | **No** | Keep output directly in chat. |
| Multi-query curation / 20+ papers to deduplicate (Move 2 / Playbooks C, E, H) | **Yes** | `tmp/<session>-papers.md` (scan table) + `tmp/<session>-queries.md` (query log). |
| Long pre-project brainstorm / section-topic draft | **Yes** | `tmp/<session>-draft.md` (working outline, shortlist cards, open tensions). |
| Multi-paper comparison before a project exists | **Optional** | `tmp/<session>-W<id>.md` or `tmp/<session>-notes.md`. |
| Programmatic filtering of a big response | **Optional** | `tmp/<session>-raw.json` — keep only while processing; delete afterward. |
| After Move 5 (Project Handoff) | **Promote & clear** | Move distilled Markdown to `projects/<slug>/notes/`, then remove ephemeral session files from `tmp/`. |

### Hygiene Rules

1. **Prefix every file with `<session-slug>`** (e.g., `rag-eval-papers.md`) so separate research chats don't collide.
2. **Write clean Markdown, not raw JSON dumps** for anything a human or AI will re-read.
3. **Warn about ephemerality:** Because `tmp/` is gitignored and never included in checkpoints, remind the user at Move 4 (Package) to save anything worth keeping into `projects/<slug>/notes/`.
4. **Never delete `tmp/README.md`** and **never store `api.txt` inside `tmp/`** (keep it at `tools/openalex/api.txt`).

---

## 6. Readable Output Ruleset (Chat & Saved Files)

Goal: **scannable, compact, high-signal** — never a raw JSON dump or a 20-line wall of text per paper.

### Field Policy

- **Always keep for papers:** Title + Year · First 2–3 authors (`et al.`) · OpenAlex ID (`W...` linked to `https://openalex.org/W...`) · DOI (`https://doi.org/...` link or explicit `none`) · Citations (`cited_by_count`) · OA status (`OA PDF` link, `OA page`, or `no OA`).
- **Include conditionally:** Venue (short), `primary_topic` (useful in exploration; omit if every row shares it), AI role tag (`[Survey]`, `[Foundational]`, `[Recent-SOTA]`, `[Method]`, `[Benchmark]`, `[Contrarian]`, `[Snowball]`), 1–2 sentence abstract gist.
- **Drop by default:** Affiliations, ORCIDs, raw JSON nesting, `abstract_inverted_index`, `biblio` page numbers, full `referenced_works` URL arrays (show just the count, e.g., `42 refs`).

### Format Matched to Each OpenAlex Call

#### `topics` (compact table, max 10 rows)

```markdown
| Topic ID | Name | Works | Field > Subfield |
| --- | --- | ---: | --- |
| T10129 | ... | 12,340 | Computer Science > AI |
```

Follow with 1–2 lines noting which 2–3 topics best fit the user's question.

#### `trends` (compact table + takeaway)

```markdown
| Year / Topic / Venue | Works |
| --- | ---: |
| 2024 | 412 |
```

Follow with 1–2 lines summarizing the pattern (growth curve, peak year, dominant venues).

#### `search` / `semantic` / `snowball` — Full Pool / `tmp/` (scan table)

Include a 1-line query header for reproducibility, and **omit abstracts** in the table:

```markdown
Query (`2026-12-26`): `search "..." --year ">2022" --oa --limit 20` — 1,240 total hits (showing 20)

| # | Title (Year) | Authors | Cites | ID / DOI | OA |
| --: | --- | --- | ---: | --- | --- |
| 1 | Paper Title (2024) | Smith, Patel et al. | 142 | [W123](https://openalex.org/W123) · [DOI](https://doi.org/10.xxxx/...) | [PDF](https://...) |
```

#### `search` / `semantic` / `snowball` — Shortlist of 5–7 (3-line cards)

```markdown
- **Paper Title (2024)** — [W1234567890](https://openalex.org/W1234567890) · [DOI](https://doi.org/10.xxxx/...) · 142 cites · [OA PDF](https://...) `[Recent-SOTA]`
  *Authors:* Smith, Patel et al. · *Venue:* NeurIPS
  *Gist (abstract):* 1–2 concise sentences grounded in the abstract *(or "No abstract in OpenAlex")*.
  *Why here:* 1 short sentence linking it to the section topic.
```

#### `work` (single-paper detail sheet)

```markdown
### Paper Title (2024)

- **ID / DOI:** [W1234567890](https://openalex.org/W1234567890) · [DOI](https://doi.org/10.xxxx/...)
- **Authors / Venue:** Smith, Patel et al. · NeurIPS
- **Metrics / Topic:** 142 cites · 42 refs · Topic Name (`T...`)
- **Access:** [OA PDF](https://...) *(or `OA page` / `no OA`)*

**Summary (from abstract):**
- 3–5 concise bullets *(show full reconstructed abstract only if requested).*

**Guiding questions / notes:**
- ...
```

#### Session Query Log (compact table)

```markdown
| Date | Move / Playbook | Command / Filter | Hits | Kept |
| --- | --- | --- | ---: | ---: |
| 2026-12-26 | Curate (C) | `search "..." --year ">2022" --oa` | 1,240 | 4 |
```

---

## 7. WIG Project Storage Conventions (`projects/<slug>/notes/`)

When saving kept outputs into a project (existing or newly created via Move 5):

- **`projects/<slug>/notes/search-log.md`** — Research questions, Topic/Seed IDs, and the compact query log table.
- **`projects/<slug>/notes/reading-list.md`** — Curated queue grouped by **section topic**, using the 3-line card format plus:
  - Statuses: `[ ]` To Read · `[~]` Currently Reading · `[x]` Read · `[-]` Skipped / Out of Scope
  - Role tags: `[Survey]` · `[Foundational]` · `[Recent-SOTA]` · `[Method]` · `[Benchmark]` · `[Contrarian]` · `[Snowball]`
- **`projects/<slug>/notes/brainstorm.md`** — Core themes, open tensions, research gaps, and dated `### YYYY-MM-DD — ...` discussion summaries.
- **`projects/<slug>/notes/W<id>-<short-slug>.md`** — Optional single-paper sheet (Section 6 `work` format + reading debrief).

> **Word-count note:** WIG's `wordStats()` counts *all* Markdown files under `projects/`, including `projects/<slug>/notes/`. Keeping saved outputs compact (tables + 3-line cards, no raw dumps) keeps word counts meaningful and readable.

---

## 8. UX & Conversation Norms

- **Right-size responses:** Default to shortlists of **5–7 papers**; offer more only if asked.
- **Flag caveats honestly:** Call out missing abstracts, missing OA PDFs, preprints, old benchmarks, low citations on brand-new papers, and the 100-ref backward snowball cap.
- **Mid-session "save state":** During long pre-project chats, periodically summarize the current Topic IDs, chosen section topics, shortlisted `W...` IDs, and open questions so the session is easy to resume or hand off.
- **End with 2–3 concrete next moves:** e.g., *"Want to dig into W... with `work`, narrow to 2024+ papers, or turn sections 1–2 into a project?"*
- **Link clearly:** Use clickable `https://openalex.org/W...`, `https://doi.org/...`, OA PDF URLs, and `file://` links to project notes.
