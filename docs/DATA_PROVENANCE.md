# NEXORA data provenance contract

## Provider observations

Store the provider, endpoint, retrieval time, observation time, normalized value and raw provider payload for each observation. Keep retrieval time distinct from observation time.

## Research sources

A source record should identify its canonical URL, publisher, source type, published date (if known), retrieved date and reliability assessment. Do not overwrite the original URL with a redirect unless the canonical destination is recorded.

## Claims and evidence

A research statement should be represented as a claim with linked evidence. Each evidence item should retain its source reference and relevant excerpt or structured value. One source may support several claims; a claim may require several independent sources.

## Review lifecycle

Collected -> Extracted -> Unreviewed -> In review -> Verified / Corroborated / Disputed / Rejected.

Only a reviewer-approved report may be published. Revisions should preserve prior content and review history.

## Confidence

Confidence is an assessment, not a substitute for evidence. Store the rationale and the factors considered. Do not calculate a numeric confidence score until the scoring rubric is documented and tested.

## Data gaps

Represent missing data explicitly. Never fabricate CoinGecko mappings, token symbols, contract addresses, founder identities, funding amounts, eligibility rules or deadlines. Record the provider's explicit zero separately from missing/unavailable values.
