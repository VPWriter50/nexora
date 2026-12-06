

### Structural repair update — 2026-12-06

A later Figma edit successfully reparented the Sources content frame **51:298** from the desktop root **51:218** into the intended **Main content** frame **51:238**. The resulting child-local position is x=28, y=243; the content frame remains 1166×647 and the main-content frame is 1222×960. The Figma Plugin API call returned these post-mutation parent and geometry values, so the prior out-of-bounds parenting defect is structurally repaired.

The subsequent full-frame screenshot request was blocked by the Figma MCP Starter-plan call limit. Therefore no screenshot-based visual acceptance was possible. A mobile Sources frame has still not been created. The desktop Sources state remains **structurally repaired but visually unverified and not accepted**. Do not upgrade or pay to continue.

### Updated gate

- [x] Reparent desktop Sources content into Main content; verify parent ID and local bounds from Figma readback.
- [ ] Capture and inspect desktop Sources full-frame screenshot when the free tool allowance is available.
- [ ] Create and visually validate a separate 390×844 mobile Sources state.
- [ ] Complete responsive/accessibility checks and owner approval.

Frontend implementation remains blocked. No frontend code, Supabase objects/data, production configuration, provider activation, or deployment settings were changed.


## Sources fixture acceptance matrix — 2026-12-06

This is a deterministic, synthetic-only test specification for the Sources presentation layer. It does not create database rows, call source URLs, or authorize frontend implementation before design approval.

| Fixture | Synthetic input condition | Required expected behavior |
|---|---|---|
| S01 exact shared source | Two evidence rows have the same non-null `source_id` | One source entry; two linked claims; each claim retains its own status and confidence |
| S02 same hostname, different path | Different source IDs and URLs on one hostname | Two separate source entries |
| S03 same URL, different publisher | Different source IDs, identical URL, different publisher values | Two separate entries; never merge by URL alone |
| S04 missing source ID | Null source ID, otherwise matching metadata | Separate entry per evidence row |
| S05 missing URL | Non-null source ID, null URL | Source remains visible; link unavailable |
| S06 missing name | Non-null source ID, null source name | Fallback label; do not infer name from hostname |
| S07 missing publisher | Null publisher | Publisher not recorded |
| S08 missing publication time | Null `published_at` | Publication date not recorded; do not use retrieval time |
| S09 missing retrieval time | Null `retrieved_at` | Retrieval time not recorded; do not use `created_at` |
| S10 malformed URL | Invalid absolute URL | Plain text; no anchor |
| S11 unsafe scheme | `javascript:`, `data:`, or `file:` URL | Plain text; no anchor |
| S12 protocol-relative or relative URL | URL begins with `//` or has no absolute scheme | Plain text; no anchor |
| S13 credential-bearing URL | URL embeds username/password | Plain text; no anchor |
| S14 multiple retrieval instants | Same source ID with distinct retrieval times | Latest recorded instant labelled as latest among linked records; per-claim time preserved |
| S15 conflicting claim states | Same source ID linked to verified, pending, disputed, unverified, or unknown claims | Display statuses per claim; no source-level verdict or automatic winner |
| S16 verification timestamp | Claim has `verified_at` and `retrieved_at` | Keep claim verification time distinct from source retrieval time |
| S17 empty project evidence | No rows for selected project | Honest empty state; no invented source cards or completeness claim |
| S18 unsafe publisher attribution | Publisher text resembles an official/endorsed label | Treat as stored attribution only; do not assert authenticity or ownership |

### Test assertions

1. Grouping key is exact, non-null `source_id`; null IDs never group.
2. Every displayed source/claim count is scoped to the loaded evidence set.
3. Verification status, confidence score, reliability level, verification timestamp, publication timestamp, retrieval timestamp, and evidence creation timestamp remain distinct fields.
4. URL validation accepts only absolute HTTP(S) URLs with a non-empty hostname and no embedded credentials.
5. Rejected URLs never become clickable, even if a browser parser can partially normalize them.
6. External anchors, when rendered, use `target="_blank"` and `rel="noopener noreferrer"`.
7. Fixture values are explicitly synthetic and are never inserted into Supabase or presented as real project records.

### Execution gate

Run these tests only after the desktop and mobile Sources designs are screenshot-validated and explicitly approved. Until then this matrix is a reviewable acceptance specification, not permission to build or change the frontend.
