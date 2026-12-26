# OpenAlex API Cookbook

Reference for querying OpenAlex efficiently and accurately from `tools/openalex/scripts/oa.mjs` or on-demand `curl` calls. See [WORKFLOWS.md](WORKFLOWS.md) for the User / AI / OpenAlex process, scenario playbooks, and readable output formats.

---

## 0. Quick Map: Workflow Move → Query Pattern

| Move / Scenario | `oa.mjs` command | Cost Tier | Output Format |
| --- | --- | --- | --- |
| **Explore** (A, B) | `topics`, `trends --by year\|topic\|venue` | $0.10–$1.00 / 1k | Compact table + 1–2 line takeaway |
| **Curate — classics / recent OA** (C, E, H) | `search --topic T... --year ... --oa --sort cites\|recent` | $0.10–$1.00 / 1k | Scan table (`tmp/`) + 3-line cards |
| **Curate / Brainstorm — idea or draft text** (B, E, F) | `semantic "<idea or paragraph>" --oa --year ...` | $1.00 / 1k | Scan table + 3-line cards |
| **Curate / Seed deep-dive** (C, D, H) | `snowball <W_ID> --dir forward\|backward\|related` | $0.10 / 1k *(backward: free seed + batch; first 100 refs only)* | Scan table + top picks |
| **Verify / Reading companion / Quick lookup** (D, E, F, G, I) | `work <W_ID_or_DOI>` | **Free ($0.00)** | Metadata block + bullets *(full abstract on request)* |

> **CLI coverage note:** `oa.mjs` does not currently wrap `--type review|article`, `title_and_abstract.search`, `primary_topic.subfield.id` / `field.id`, or `--sort` on `semantic` / `snowball --dir related`. Use raw `curl` with the verified patterns below only when you specifically need those filters, and never print the API key.

---

## 1. Authentication & Rate Limits

- **API Key:** Loaded from `OPENALEX_API_KEY` or `tools/openalex/api.txt` at runtime (`?api_key=...`). Never print, echo, or commit the key.
- **Free Key Budget:** **$1.00/day (100,000 credits/day)**, up to **100 requests/second**.
- **Monitoring:** Every response returns `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Credits-Used`, and `X-RateLimit-Reset`. Check remaining budget with:
  ```bash
  node tools/openalex/scripts/oa.mjs budget
  ```

---

## 2. Operation Credit Costs (per 1,000 calls)

| Operation Type | Example Endpoint / Pattern | Cost / 1,000 Calls | Usage Policy |
| --- | --- | --- | --- |
| **Single Entity Lookup** | `/works/W...` or `/works/https://doi.org/...` | **Free ($0.00)** | Use freely for inspecting full metadata, references, and abstracts. |
| **List + Filter** | `/works?filter=primary_topic.id:T...` | **$0.10** (0.1 cr/call) | Primary workhorse. Always combine with `per_page=100` and `select=`. |
| **Batch ID Lookup** | `/works?filter=openalex:W1\|W2\|...&per_page=100` | **$0.10** (0.1 cr/call) | Fetch up to 100 works in one call (ideal for backward snowballing). |
| **Keyword / Semantic Search** | `?search=...` or `?search.semantic=...` | **$1.00** (1.0 cr/call) | Use intentionally for initial discovery; switch to filters afterward. |
| **Group By Aggregation** | `?group_by=publication_year` | **$0.10 – $1.00** | Great for macro trend snapshots (1 call replaces dozens of counts). |
| **Content API (Cached PDF)** | Content download route | **$10.00** | **Do not use by default.** Prefer `best_oa_location.pdf_url` / `open_access.oa_url`. |

---

## 3. Payload Optimization (`select` & `abstract_inverted_index`)

Always pass `select=` on list and search queries to keep responses fast and compact:

```text
select=id,doi,title,publication_year,cited_by_count,type,open_access,best_oa_location,primary_location,primary_topic,authorships,abstract_inverted_index
```

OpenAlex returns abstracts as an **inverted index** (`{ "word": [pos1, pos2], ... }`). Client tools reconstruct readable abstracts by flattening `(position, word)` pairs, sorting by `position`, and joining with spaces.

---

## 4. Verified Query Patterns

### 4.1 Discover Topics First (Domain → Field → Subfield → Topic)

```http
GET https://api.openalex.org/topics?search=autonomous+scientific+discovery&per_page=10
```

Once a Topic ID (`T...`) is found, filter `/works` with `primary_topic.id:T...`, `primary_topic.subfield.id:...`, or `primary_topic.field.id:...`.

### 4.2 Balanced Paper Discovery

- **Seminal / Foundational Classics:**
  ```http
  /works?search="mechanistic interpretability"&filter=publication_year:<2024&sort=cited_by_count:desc&per_page=25
  ```
- **Survey & Review Papers:**
  ```http
  /works?search="sparse autoencoders"&filter=type:review|article,title.search:survey|review&sort=cited_by_count:desc&per_page=20
  ```
- **Recent Open-Access Papers (Directly Readable PDFs):**
  ```http
  /works?filter=primary_topic.id:T...,publication_year:>2023,is_oa:true&sort=cited_by_count:desc&per_page=25
  ```
- **Field-Scoped & Exact Searches:**
  - `filter=title_and_abstract.search:"agentic workflow"` — avoids noisy full-text matches.
  - `search.exact=CRISPR` — disables stemming for exact term matching.
  - `filter=has_fulltext:true,fulltext.search:"specific method name"` — searches inside indexed full texts.
- **Semantic Search (Concept / Abstract Matching):**
  ```http
  /works?search.semantic=<paragraph or research idea up to 2000 chars>&filter=publication_year:>2021,is_oa:true&per_page=25
  ```
  *(Constraints: `search.semantic` returns up to 50 results, cannot be combined with `cited_by_count` or country-code filters, and cannot share a request with `search=` or `search.exact=`.)*

### 4.3 Citation Snowballing & Related Works

- **Forward Citations (Papers that CITE seed `W...`):**
  ```http
  /works?filter=cites:W2741809807&sort=cited_by_count:desc&per_page=25
  ```
- **Backward Citations (References INSIDE seed `W...`):**
  1. Fetch `/works/W2741809807?select=id,title,referenced_works` (**free**).
  2. Batch-fetch up to 100 referenced IDs at once:
     ```http
     /works?filter=openalex:W1|W2|W3|...&per_page=100&sort=cited_by_count:desc
     ```
- **Algorithmically Related Works:**
  ```http
  /works?filter=related_to:W2741809807&per_page=20
  ```

### 4.4 Landscape & Trend Analysis (`group_by`)

- **Growth curve by year:** `/works?filter=primary_topic.id:T...&group_by=publication_year`
- **Top sub-topics in a search:** `/works?search=...&group_by=primary_topic.id`
- **Leading journals/venues:** `/works?filter=primary_topic.id:T...&group_by=primary_location.source.id`
