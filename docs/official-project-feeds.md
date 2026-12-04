# Official project announcement and release feeds

## Initial curated sources

1. Ethereum Foundation blog RSS: `https://blog.ethereum.org/en/feed.xml`
2. Go Ethereum releases Atom: `https://github.com/ethereum/go-ethereum/releases.atom`
3. Agave releases Atom: `https://github.com/anza-xyz/agave/releases.atom`

The Ethereum Foundation blog feed is the official feed for protocol, research, testnet and ecosystem announcements. The Go Ethereum and Agave release feeds follow the projects' official release pages.

## Ingestion behavior

- Edge Function: `sync-official-project-feeds`
- Schedule: every 30 minutes.
- Sequential feed requests with a one-second delay.
- 20-second per-feed timeout and 5 MB response-size guard.
- Up to 40 newest entries per feed per run.
- Idempotent upsert by feed and external item identifier.
- Store title, canonical item URL, publication/update timestamps, short plain-text review snippet and feed category.
- Ingestion runs and per-feed HTTP health are recorded.

## Research quality safeguards

- Items begin with `review_status='unreviewed'`.
- No automatic project assignment.
- No automatic promotion into verified evidence.
- A release entry proves that the publisher posted a release notice; it does not verify all claims inside the release notes.
- Feed data is backend-only. RLS is enabled and browser roles have no table or view access.
- Each feed is marked `internal_review_only` until its licensing, caching, attribution and redistribution requirements are reviewed.
- The public Sources & credits page identifies the publishers and links to their official feeds/releases. The announcements themselves are not republished.

## Operational references

- Ethereum Foundation official blog: https://blog.ethereum.org/
- Go Ethereum official releases: https://github.com/ethereum/go-ethereum/releases
- Agave official releases: https://github.com/anza-xyz/agave/releases
- Ethereum Foundation RSS feed discovery: https://blog.ethereum.org/en/feed.xml

## Next expansion

Add sources only after verifying that the feed is controlled by the project or its official development organization. Prioritize protocol foundations, client releases, security advisories, testnet announcements, grant programs and governance forums. Do not scrape third-party social platforms or republish their content without explicit permission.
