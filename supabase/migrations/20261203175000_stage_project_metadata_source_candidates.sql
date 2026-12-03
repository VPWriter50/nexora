-- Stage existing project metadata URLs as unverified research discovery leads.
-- This intentionally does NOT create research_sources or evidence records.
-- Every staged URL requires manual review for reachability, ownership, official status,
-- content relevance, and publication details before it can be accepted as a source.

BEGIN;

WITH candidates AS (
  SELECT
    t.id,
    COALESCE(NULLIF(p.website_url, ''), NULLIF(p.github_url, '')) AS candidate_url,
    p.name || CASE
      WHEN NULLIF(p.website_url, '') IS NOT NULL
        THEN ' — recorded website URL (review required)'
      ELSE ' — recorded GitHub URL (review required)'
    END AS candidate_title,
    CASE
      WHEN NULLIF(p.website_url, '') IS NOT NULL
        THEN 'project_metadata_website'
      ELSE 'project_metadata_github'
    END AS candidate_type
  FROM public.research_enrichment_tasks AS t
  JOIN public.projects AS p ON p.id = t.project_id
  WHERE t.status = 'queued'
    AND t.candidate_source_url IS NULL
    AND COALESCE(NULLIF(p.website_url, ''), NULLIF(p.github_url, '')) ~* '^https?://'
)
UPDATE public.research_enrichment_tasks AS t
SET
  candidate_source_url = c.candidate_url,
  candidate_source_title = c.candidate_title,
  candidate_source_type = c.candidate_type,
  candidate_publisher = LOWER((REGEXP_MATCH(c.candidate_url, '^https?://([^/]+)'))[1]),
  candidate_reliability_level = 'unassessed',
  reviewer_notes = 'Discovery lead copied from existing project metadata. This is not an accepted research source. Verify URL reachability, project ownership, official status, content relevance, and publication details before acceptance. No evidence claim has been extracted or verified.',
  status = 'awaiting_review'
FROM candidates AS c
WHERE t.id = c.id;

-- Post-update verification: counts are checked in a separate statement snapshot.
SELECT
  status,
  COUNT(*) AS task_count,
  COUNT(*) FILTER (WHERE candidate_source_url IS NOT NULL) AS with_candidate_url,
  COUNT(DISTINCT candidate_source_url) AS distinct_candidate_urls
FROM public.research_enrichment_tasks
GROUP BY status
ORDER BY status;

SELECT
  candidate_source_type,
  COUNT(*) AS task_count,
  COUNT(DISTINCT candidate_source_url) AS distinct_urls
FROM public.research_enrichment_tasks
WHERE candidate_source_url IS NOT NULL
GROUP BY candidate_source_type
ORDER BY candidate_source_type;

COMMIT;
