# NEXORA Verified Open-Data Registry — First Pass
**Research date:** 6 December 2026  
**Branch:** `design/a-to-z-intelligence-ux`  
**Status:** documentation-only; no live API calls or ingestion performed.

## Purpose and scope

This is the first rights-checked shortlist for NEXORA's product families. It deliberately prioritises datasets whose publisher identifies a clear open licence. It is not an exhaustive catalogue and is not legal advice. "Verified" here means the publisher's primary-source licensing page was checked on the research date; it does not mean every field, linked document, image, repository, or upstream record in the dataset has identical rights.

### Status definitions

- **GREEN — open dataset licence identified:** commercial reuse is expressly supported by CC0 or CC BY 4.0 for the named dataset. Keep the licence evidence and required notices. A GREEN dataset may proceed to schema/quality review and synthetic adapter work; live ingestion still needs owner approval.
- **GREEN-SCOPED — reuse expressly stated, but content scope matters:** only the named government-created/public-filing material is covered; exclude third-party assets and exhibits unless their rights are independently clear.
- **AMBER — access is public, rights or record scope incomplete:** catalogue and link only. No production ingestion or customer display.
- **RED — known restriction:** do not use for NEXORA commercial product without the required licence/permission.

## 1. Verified open-data shortlist

| ID | Publisher / dataset | Licence evidence | Free access method | Commercial reuse | Storage / display / redistribution | NEXORA use | Decision |
|---|---|---|---|---|---|---|---|
| ODS-001 | GLEIF — LEI and Legal Entity Reference Data | CC0 1.0 stated in GLEIF Data Terms of Use | Web lookup, API and downloadable repository | Yes, CC0 | CC0 permits reuse; keep provenance and retrieval timestamp | Entity resolution for companies, funds, investors, exchanges, institutions and legal-entity verification | GREEN |
| ODS-002 | OpenAlex — scholarly metadata dataset | OpenAlex states its data is CC0 and explicitly permits storage, display and commercial redistribution | API; bulk data; keyless casual API access and free key for higher capacity | Yes | OpenAlex data may be stored, displayed and redistributed commercially; linked full-text articles remain separately licensed | Research dossier citations, authors, institutions, topics, works and research trends | GREEN |
| ODS-003 | Wikidata — structured data in main, Property, Lexeme and EntitySchema namespaces | CC0 1.0 public-domain dedication | SPARQL/API and dumps | Yes | Structured data may be copied, modified, distributed and used commercially; other Wikimedia namespaces/content have different terms | Entity aliases, external identifiers, organization/project cross-references and knowledge graph enrichment | GREEN |
| ODS-004 | ROR — Research Organization Registry IDs and metadata | CC0 1.0 stated in ROR Terms of Use | Search, REST API and full data dump | Yes | ROR IDs and metadata have no use restrictions under CC0; ROR website content, logos and code have separate licences | Universities, research centres, incubators, funders, labs and institutional identity matching | GREEN |
| ODS-005 | Electric Capital — Open Dev Data dataset and taxonomy | Repository says data/documentation are CC BY 4.0; code is MIT (separate licences) | Public repository, CLI and downloadable Parquet datasets | Yes, with CC BY attribution | Data can be reused commercially if attribution, licence link and change indication are supplied; preserve source/version and methodology | Crypto ecosystem taxonomy, developer activity and repository-to-ecosystem mapping | GREEN |

### Required attribution / handling

**GLEIF**
- Dataset: LEI and LE-RD reference data only.
- Licence: CC0 1.0 Universal.
- Preserve: LEI, legal name, entity status, jurisdiction, registration metadata, source URI, source version/retrieval timestamp.
- Quality note: an LEI record is not proof that a company is solvent, trustworthy, regulated, or affiliated with a crypto project.

**OpenAlex**
- Dataset: OpenAlex data records and metadata, not the copyright in linked scholarly works.
- Licence: CC0.
- Preserve: OpenAlex ID, DOI/ORCID/ROR identifiers where supplied, work type, publication date, source and retrieval time.
- Important: do not assume an article PDF, publisher page, abstract copied from a third party, or full text is separately reusable merely because OpenAlex metadata is CC0. Link to the source work and inspect its own licence before storing or displaying full text.

**Wikidata**
- Dataset: structured data in the main, Property, Lexeme and EntitySchema namespaces.
- Licence: CC0.
- Preserve: QIDs, property IDs, statement qualifiers, references, rank, language and retrieval time.
- Quality note: Wikidata is collaborative and secondary. A statement is a lead with a citation, not independent proof. Retain the statement reference and require corroboration for high-impact claims.

**ROR**
- Dataset: ROR identifiers and registry metadata.
- Licence: CC0.
- Preserve: ROR ID, names/aliases, organization type, country, relationships, domains, registry version and retrieval date.
- Quality note: ROR focuses on research and funding organizations; it is not a universal company registry and does not establish current legal status.

**Electric Capital Open Dev Data**
- Dataset licence: CC BY 4.0. Repository code licence: MIT. Do not confuse the two.
- Required attribution: "Open Dev Data by Electric Capital", link to https://github.com/electric-capital/open-dev-data, and link to CC BY 4.0.
- If modified, indicate changes. Keep dataset version, extraction date and methodology notes.
- Operational constraint: the repository notes the full dataset can require substantial local disk (around 100 GB including working database). A full mirror is not a zero-cost operational assumption. Start with a selected/lite subset and check current file sizes before downloading.
- Quality note: developer activity is a proxy, not a direct measure of adoption, users, revenue, security, or investment quality.

## 2. Scoped public-record source

| ID | Publisher / dataset | Publisher statement | Scope and caveat | Decision |
|---|---|---|---|---|
| GOV-001 | U.S. SEC — EDGAR government-created content and public filing content | SEC FAQ says government-created SEC content and EDGAR public filing content are free to access and reuse | Apply SEC fair-access rules; current SEC page states max 10 requests/second. Exclude third-party copyrighted content such as stock art and review filing exhibits/attachments individually. Never treat a filing allegation or issuer statement as verified truth. | GREEN-SCOPED |

SEC API access is unauthenticated and the SEC provides submissions and XBRL data APIs. Before implementation, confirm current fair-access guidance, identify the client, use efficient requests, and do not crawl indiscriminately. EDGAR is relevant to US issuer disclosures, fundraising/securities filings, company identity and financial facts; it is not a global company registry.

## 3. High-value candidates still held back

| Candidate | What is known | Missing verification | Decision |
|---|---|---|---|
| NIST NVD | Public vulnerability API and feeds exist | Complete record-level upstream licensing, redistribution and rate-limit review for all fields | AMBER |
| CISA KEV | Public Known Exploited Vulnerabilities catalogue | Confirm primary licence/notice and any third-party content scope before product reuse | AMBER |
| CVE List V5 | Official downloadable CVE records are available under CVE Program Terms of Use | Read and record the current CVE Program Terms, including reuse, attribution and trademarks, before production use | AMBER |
| OSV.dev | Public vulnerability API/database; records may aggregate upstream sources | Per-record licence and upstream provenance are mandatory; do not assume all records share one licence | AMBER |
| GitHub Advisory Database | Public database/repository; some content is CC BY 4.0 | Verify exact dataset scope, record provenance and current terms; repository API access does not license all GitHub content | AMBER |
| SEC company filing exhibits | Included in public filing packages | Exhibits may contain third-party copyrighted content | AMBER / exclude unless reviewed |
| Crossref, arXiv, Zenodo, OpenAIRE | Public scholarly metadata and/or APIs | Metadata licence and individual work/file licence must be separated | AMBER |
| L2BEAT, Snapshot, GeckoTerminal, mempool.space | Public data/docs or endpoints exist | Commercial display, caching, redistribution and service terms need explicit confirmation | AMBER |
| Exchange public market APIs | Public endpoints are documented | Data licence, commercial redistribution, caching, jurisdiction and rate terms | AMBER |
| CoinGecko Demo, CoinPaprika Free, Coin Metrics Community, Etherscan, The Graph, DefiLlama | Existing NEXORA review found commercial restrictions or permission gaps | Appropriate commercial licence or written permission | RED under current NEXORA decision |

## 4. Initial source-to-feature mapping

| NEXORA feature family | Start with | What the source can support | What it cannot prove |
|---|---|---|---|
| Project / ecosystem directory | Wikidata + Electric Capital + official project URLs | Identity crosswalks, ecosystem taxonomy, repository relationships | Project legitimacy, active users, audited status |
| Project intelligence dossier | Wikidata + GLEIF + official primary sources + OpenAlex | Organization identifiers, legal entity references, cited research and cross-links | Founder claims, token allocation truth, funding claims without primary evidence |
| Research and reports | OpenAlex + ROR + official research links | Bibliographic metadata, author/institution identity, citations | Copyright permission for linked papers or full text |
| Institutional / founder / backer research | ROR + GLEIF + Wikidata + SEC scoped filings | Institutional disambiguation and US public filing references | Global beneficial ownership or complete private-company cap tables |
| Developer / ecosystem intelligence | Electric Capital Open Dev Data + public repository links | Taxonomy and published developer activity signals | Adoption, product-market fit, security or investment merit |
| Security / audit evidence | NVD/CISA/CVE/OSV after record-level review + official audit URLs | Vulnerability identifiers and source-linked security disclosures | A complete audit, absence of risk, or safety guarantee |
| Funding / launch research | SEC scoped filings + official grant/launch announcements | Public disclosures and source-linked award announcements | Unannounced rounds, rumours, grant applications as confirmed awards |
| Governance | Official proposal links and Snapshot after terms review | Proposal and vote references | Comparable voting power without strategy/block context |
| Markets / token prices | No new GREEN source established in this first pass | Continue discovery and rights negotiation | Do not use existing restricted free-plan snapshots as public market data |
| Cross-border macro / FX | World Bank dataset-specific licence review; central-bank source-by-source review | Contextual macro series after rights check | Executable FX quotes or current investable prices |

## 5. Proposed canonical source-record schema

This is a logical contract for the future source registry; it is not a database migration.

| Field | Meaning |
|---|---|
| source_id | Stable internal identifier, e.g. ODS-001 |
| publisher / dataset | Provider and specific dataset name |
| docs_url / terms_url | Canonical primary-source documentation and licence |
| licence_id / licence_version | CC0-1.0, CC-BY-4.0, or provider terms version |
| terms_checked_at | Date last checked |
| access_mode | public, keyless_api, free_key, account, paid |
| free_quota / rate_limit | Published limit, with source and date |
| commercial_use | true / false / conditional / unknown |
| store_allowed / cache_allowed | Separate retention permissions |
| display_allowed / redistribute_allowed | Separate user-facing permissions |
| derivative_allowed | Whether transformations are allowed |
| attribution_text / attribution_url | Exact notice and placement requirements |
| record_level_licence | Required for aggregators and mixed-source datasets |
| provenance_fields | Original source URI, ID, publication date, retrieval time, hash/version |
| retention_and_deletion | Expiry, cache, termination and deletion rules |
| quality_notes | Coverage, freshness, completeness, known bias and limitations |
| approval_state | discovery, rights_reviewed, fixture_ready, owner_approved, production |
| reviewer / reviewed_at | Audit trail |

**Default deny:** any unknown rights flag is false. The registry must distinguish internal research, authenticated workspace use and public/customer-facing use. Provider-level approval cannot override a more restrictive upstream record licence.

## 6. No-cost execution plan

1. **Do now, without network access:** create schemas, normalizers and tests using synthetic fixtures only for the five GREEN datasets and the scoped SEC record format.
2. **Before downloading:** estimate dataset size, bandwidth, disk and refresh costs. Free licence does not mean zero infrastructure cost.
3. **First thin slice:** ROR + GLEIF + Wikidata entity matching for organizations/projects; use IDs and crosswalks, preserve all references.
4. **Second thin slice:** OpenAlex research references linked to dossier evidence; store metadata and links, not unlicensed full text.
5. **Third thin slice:** Electric Capital taxonomy subset, with CC BY attribution and an explicit dataset version. Do not mirror the full 100 GB-scale working set.
6. **Security:** keep NVD/CISA/CVE/OSV in the rights-review queue until the record-level legal and attribution map is complete.
7. **SEC:** treat as a separate, scoped adapter with fair-use throttling and exhibit exclusion.
8. **Owner gate:** only after synthetic tests, source contract and attribution display are ready should a limited live proof-of-concept be requested.

## 7. Explicit actions not taken

- No API endpoints were called and no source datasets were downloaded.
- No API keys, tokens, passwords or secrets were read or created.
- No Supabase schema, rows, RLS policies, functions, secrets or provider flags were changed.
- No production ingestion, browser display, public release, provider outreach or paid subscription was started.
- No claim is made that these sources cover every jurisdiction, project, company, token or security incident.

## 8. Primary-source references checked

- GLEIF, **LEI Data Terms of Use**: https://www.gleif.org/en/meta/lei-data-terms-of-use — says the Access Service is free and LEI/LE-RD data are under CC0 1.0.
- OpenAlex, **API reference**: https://help.openalex.org/api/ — states data is CC0 and may be stored, displayed and redistributed commercially.
- OpenAlex, **Data licences**: https://help.openalex.org/data/licenses/ — distinguishes OpenAlex data licensing from licences attached to individual works.
- OpenAlex, **Authentication**: https://help.openalex.org/api/authentication/ — keyless casual access and free API key for higher usage; exact capacity is subject to current published limits.
- Wikidata, **Licensing**: https://www.wikidata.org/wiki/Wikidata:Licensing — structured data in the named namespaces is CC0; other namespaces have different terms.
- ROR, **Terms of Use**: https://ror.org/about/terms/ — IDs and metadata are CC0 1.0; website content and logo assets have separate terms.
- Electric Capital, **Open Dev Data repository**: https://github.com/electric-capital/open-dev-data — data/documentation CC BY 4.0; code MIT; includes attribution instructions and dataset-size guidance.
- SEC, **Webmaster FAQs**: https://www.sec.gov/about/webmaster-frequently-asked-questions — SEC-created content and EDGAR public filing content are free to access and reuse, with exceptions.
- SEC, **EDGAR APIs**: https://www.sec.gov/search-filings/edgar-application-programming-interfaces — API access, datasets, update behavior and fair-access links.
- SEC, **Accessing EDGAR Data**: https://www.sec.gov/search-filings/edgar-search-assistance/accessing-edgar-data — fair-access guidance and current stated request rate.

**Research caveat:** rights can change. Re-check the primary terms and the exact dataset version immediately before any live integration or commercial launch.
