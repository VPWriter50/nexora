-- Add discovered documentation leads for a small, manually researched pilot set.
-- These remain unassessed and awaiting review; no source/evidence rows are created.

WITH replacements(slug, url, title, publisher, note) AS (
  VALUES
    ('gensyn', 'https://docs.gensyn.ai/', 'Gensyn official documentation', 'docs.gensyn.ai',
     'Located via Gensyn-linked documentation search result describing itself as official docs. Review canonical ownership and specific technical relevance before acceptance.'),
    ('gh-lambdaclass-ethrex', 'https://docs.ethrex.xyz/', 'ethrex documentation', 'docs.ethrex.xyz',
     'Repository README identifies docs.ethrex.xyz as the hosted documentation. Confirm current reachability and content before acceptance.'),
    ('dl-aave-v2', 'https://aave.com/docs', 'Aave developer documentation', 'aave.com',
     'Official Aave documentation site surfaced in current search. Confirm relevance to this historical V2 project record before acceptance.'),
    ('dl-aave-v3', 'https://aave.com/docs', 'Aave developer documentation', 'aave.com',
     'Official Aave documentation site surfaced in current search. Confirm V3-specific coverage before acceptance.'),
    ('dl-aave-v4', 'https://aave.com/docs', 'Aave developer documentation', 'aave.com',
     'Official Aave documentation site surfaced in current search. Confirm V4-specific coverage before acceptance.'),
    ('dl-aave-horizon-rwa', 'https://aave.com/docs', 'Aave developer documentation', 'aave.com',
     'Official Aave documentation site surfaced in current search. Confirm Horizon-specific coverage before acceptance.')
)
UPDATE public.research_enrichment_tasks AS t
SET
  candidate_source_url = r.url,
  candidate_source_title = r.title,
  candidate_source_type = 'discovered_documentation_reference',
  candidate_publisher = r.publisher,
  candidate_reliability_level = 'unassessed',
  reviewer_notes = r.note
FROM replacements AS r
JOIN public.projects AS p ON p.slug = r.slug
WHERE t.project_id = p.id
  AND t.task_type = 'technical_documentation'
  AND t.status = 'awaiting_review';
