-- Isolated PostgreSQL 17 schema rehearsal for the proposed NEXORA evidence model.
-- Synthetic fixture only. This is NOT a production migration and must never be applied
-- to the hosted NEXORA project. The script builds minimal legacy-table stand-ins,
-- validates constraints/FKs/composite links, and checks the intentionally closed RLS baseline.
\set ON_ERROR_STOP on

BEGIN;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

CREATE TABLE public.research_sources (id uuid PRIMARY KEY);
CREATE TABLE public.projects (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (id uuid PRIMARY KEY);
CREATE TABLE public.founders (id uuid PRIMARY KEY);
CREATE TABLE public.funding_rounds (id uuid PRIMARY KEY);
CREATE TABLE public.ecosystems (id uuid PRIMARY KEY);
CREATE TABLE public.investors (id uuid PRIMARY KEY);
CREATE TABLE public.evidence (
  id uuid PRIMARY KEY,
  project_id uuid REFERENCES public.projects(id) ON DELETE RESTRICT,
  source_id uuid REFERENCES public.research_sources(id) ON DELETE RESTRICT,
  claim text NOT NULL
);

CREATE TABLE public.research_source_records (
  id uuid PRIMARY KEY,
  source_id uuid NOT NULL REFERENCES public.research_sources(id) ON DELETE RESTRICT,
  external_record_id text,
  canonical_uri text NOT NULL,
  record_type text NOT NULL CHECK (record_type IN (
    'filing','announcement','article','dataset_release','governance_proposal',
    'report','api_observation','other'
  )),
  title text,
  publisher_record_version text,
  published_at timestamptz,
  retrieved_at timestamptz NOT NULL,
  observed_at timestamptz,
  content_fingerprint text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT research_source_records_external_id_nonempty
    CHECK (external_record_id IS NULL OR length(btrim(external_record_id)) > 0),
  CONSTRAINT research_source_records_fingerprint_prefix
    CHECK (content_fingerprint IS NULL OR content_fingerprint ~ '^[a-z0-9_-]+:[[:xdigit:]]+
CREATE UNIQUE INDEX research_source_records_uri_version_uidx
  ON public.research_source_records(source_id, canonical_uri, publisher_record_version)
  WHERE publisher_record_version IS NOT NULL;
CREATE UNIQUE INDEX research_source_records_external_id_uidx
  ON public.research_source_records(source_id, external_record_id)
  WHERE external_record_id IS NOT NULL;
CREATE INDEX research_source_records_source_idx ON public.research_source_records(source_id);
CREATE INDEX research_source_records_published_idx ON public.research_source_records(published_at);
CREATE INDEX research_source_records_retrieved_idx ON public.research_source_records(retrieved_at);
CREATE INDEX research_source_records_type_idx ON public.research_source_records(record_type);

CREATE TABLE public.evidence_source_records (
  id uuid PRIMARY KEY,
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE RESTRICT,
  source_record_id uuid NOT NULL REFERENCES public.research_source_records(id) ON DELETE RESTRICT,
  locator text CHECK (locator IS NULL OR char_length(locator) <= 300),
  excerpt text CHECK (excerpt IS NULL), -- v1 fail-closed: no excerpt retention until operation-specific rights scopes exist
  attribution_text text,
  licence_id text,
  rights_status text NOT NULL DEFAULT 'unknown'
    CHECK (rights_status IN ('unknown','review_required','allowed','restricted')),
  rights_reviewed_at timestamptz,
  rights_reviewer_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_source_records_allowed_requires_review
    CHECK (rights_status <> 'allowed' OR (
      licence_id IS NOT NULL AND length(btrim(licence_id)) > 0
      AND rights_reviewed_at IS NOT NULL AND rights_reviewer_id IS NOT NULL
    )),
  CONSTRAINT evidence_source_records_evidence_source_unique UNIQUE (evidence_id, source_record_id)
);
CREATE INDEX evidence_source_records_evidence_idx ON public.evidence_source_records(evidence_id);
CREATE INDEX evidence_source_records_source_idx ON public.evidence_source_records(source_record_id);
CREATE INDEX evidence_source_records_rights_idx ON public.evidence_source_records(rights_status);

CREATE TABLE public.evidence_dossier_mappings (
  id uuid PRIMARY KEY,
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE RESTRICT,
  target_project_id uuid REFERENCES public.projects(id) ON DELETE RESTRICT,
  target_organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  target_founder_id uuid REFERENCES public.founders(id) ON DELETE RESTRICT,
  target_funding_round_id uuid REFERENCES public.funding_rounds(id) ON DELETE RESTRICT,
  target_ecosystem_id uuid REFERENCES public.ecosystems(id) ON DELETE RESTRICT,
  target_investor_id uuid REFERENCES public.investors(id) ON DELETE RESTRICT,
  relation_type text NOT NULL CHECK (relation_type IN (
    'about','mentions','related_to','founded_by','founder_of','backed_by',
    'investor_in','issued_by','raised_in','member_of','operates_in'
  )),
  mapping_status text NOT NULL DEFAULT 'proposed'
    CHECK (mapping_status IN ('proposed','review_required','approved','rejected')),
  mapping_method text NOT NULL
    CHECK (mapping_method IN ('explicit_identifier','manual_review','source_record_reference')),
  mapping_note text CHECK (mapping_note IS NULL OR char_length(mapping_note) <= 1500),
  created_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_dossier_mappings_exactly_one_target CHECK (
    num_nonnulls(target_project_id,target_organization_id,target_founder_id,
      target_funding_round_id,target_ecosystem_id,target_investor_id) = 1
  ),
  CONSTRAINT evidence_dossier_mappings_relation_target CHECK (
    CASE
      WHEN relation_type IN ('about','mentions','related_to') THEN true
      WHEN relation_type = 'founded_by' THEN target_founder_id IS NOT NULL
      WHEN relation_type = 'founder_of' THEN
        target_project_id IS NOT NULL OR target_organization_id IS NOT NULL
      WHEN relation_type = 'backed_by' THEN
        target_investor_id IS NOT NULL OR target_organization_id IS NOT NULL
      WHEN relation_type = 'investor_in' THEN
        target_project_id IS NOT NULL OR target_organization_id IS NOT NULL
        OR target_funding_round_id IS NOT NULL
      WHEN relation_type = 'issued_by' THEN target_organization_id IS NOT NULL
      WHEN relation_type = 'raised_in' THEN target_funding_round_id IS NOT NULL
      WHEN relation_type IN ('member_of','operates_in') THEN target_ecosystem_id IS NOT NULL
      ELSE false
    END
  ),
  CONSTRAINT evidence_dossier_mappings_review_pair CHECK (
    (mapping_status IN ('approved','rejected')
      AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL)
    OR
    (mapping_status IN ('proposed','review_required')
      AND reviewer_id IS NULL AND reviewed_at IS NULL)
  ),
  CONSTRAINT evidence_dossier_mappings_id_evidence_unique UNIQUE (id,evidence_id)
);
CREATE UNIQUE INDEX evidence_mapping_project_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_project_id,relation_type)
  WHERE target_project_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_organization_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_organization_id,relation_type)
  WHERE target_organization_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_founder_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_founder_id,relation_type)
  WHERE target_founder_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_round_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_funding_round_id,relation_type)
  WHERE target_funding_round_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_ecosystem_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_ecosystem_id,relation_type)
  WHERE target_ecosystem_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_investor_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_investor_id,relation_type)
  WHERE target_investor_id IS NOT NULL;
CREATE INDEX evidence_mapping_evidence_idx ON public.evidence_dossier_mappings(evidence_id);
CREATE INDEX evidence_mapping_status_idx ON public.evidence_dossier_mappings(mapping_status);
CREATE INDEX evidence_mapping_relation_idx ON public.evidence_dossier_mappings(relation_type);

CREATE TABLE public.evidence_mapping_source_records (
  mapping_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  source_record_id uuid NOT NULL,
  PRIMARY KEY (mapping_id,source_record_id),
  CONSTRAINT evidence_mapping_source_mapping_fk
    FOREIGN KEY (mapping_id,evidence_id)
    REFERENCES public.evidence_dossier_mappings(id,evidence_id) ON DELETE RESTRICT,
  CONSTRAINT evidence_mapping_source_evidence_record_fk
    FOREIGN KEY (evidence_id,source_record_id)
    REFERENCES public.evidence_source_records(evidence_id,source_record_id) ON DELETE RESTRICT
);

-- Every new exposed table starts RLS-enabled. Authenticated SELECT is granted to
-- model the existing internal research read surface, but no policy means fail-closed.
ALTER TABLE public.research_source_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_source_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_dossier_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_mapping_source_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_source_records, public.evidence_source_records,
  public.evidence_dossier_mappings, public.evidence_mapping_source_records FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT ON public.research_source_records, public.evidence_source_records,
  public.evidence_dossier_mappings, public.evidence_mapping_source_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_source_records,
  public.evidence_source_records, public.evidence_dossier_mappings,
  public.evidence_mapping_source_records TO service_role;

-- Minimal deterministic fixtures.
INSERT INTO auth.users(id) VALUES
 ('00000000-0000-0000-0000-000000000901'),
 ('00000000-0000-0000-0000-000000000902');
INSERT INTO public.research_sources(id) VALUES ('00000000-0000-0000-0000-000000000101');
INSERT INTO public.projects(id) VALUES ('00000000-0000-0000-0000-000000000201');
INSERT INTO public.organizations(id) VALUES ('00000000-0000-0000-0000-000000000202');
INSERT INTO public.founders(id) VALUES ('00000000-0000-0000-0000-000000000203');
INSERT INTO public.funding_rounds(id) VALUES ('00000000-0000-0000-0000-000000000204');
INSERT INTO public.ecosystems(id) VALUES ('00000000-0000-0000-0000-000000000205');
INSERT INTO public.investors(id) VALUES ('00000000-0000-0000-0000-000000000206');
INSERT INTO public.evidence(id,project_id,source_id,claim) VALUES
 ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim A'),
 ('00000000-0000-0000-0000-000000000302','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim B');
INSERT INTO public.evidence(id,project_id,source_id,claim) VALUES
 ('00000000-0000-0000-0000-000000000303','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim C');
INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,publisher_record_version,retrieved_at)
VALUES
 ('00000000-0000-0000-0000-000000000401','00000000-0000-0000-0000-000000000101','https://example.invalid/record-a','announcement','v1',now()),
 ('00000000-0000-0000-0000-000000000402','00000000-0000-0000-0000-000000000101','https://example.invalid/record-b','filing',now());
INSERT INTO public.evidence_source_records(id,evidence_id,source_record_id,rights_status)
VALUES ('00000000-0000-0000-0000-000000000501',
 '00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000401','unknown');

-- Unversioned URI observations are allowed to repeat; retrieval time and internal IDs
-- distinguish observations when the publisher exposes no version identifier.
INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,retrieved_at)
VALUES
 ('00000000-0000-0000-0000-000000000409','00000000-0000-0000-0000-000000000101','https://example.invalid/unversioned','article',now()),
 ('00000000-0000-0000-0000-000000000410','00000000-0000-0000-0000-000000000101','https://example.invalid/unversioned','article',now());

-- Valid investor-directed mapping and a matching support-source link.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_investor_id,relation_type,mapping_method
) VALUES (
 '00000000-0000-0000-0000-000000000601',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000206',
 'backed_by','explicit_identifier'
);
INSERT INTO public.evidence_mapping_source_records(mapping_id,evidence_id,source_record_id)
VALUES ('00000000-0000-0000-0000-000000000601',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000401');

INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,relation_type,mapping_method
) VALUES (
 '00000000-0000-0000-0000-000000000607',
 '00000000-0000-0000-0000-000000000302',
 '00000000-0000-0000-0000-000000000201',
 'about','manual_review'
);

-- Positive database-level coverage of each relationship predicate and target family.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,target_organization_id,target_founder_id,
 target_funding_round_id,target_ecosystem_id,target_investor_id,relation_type,mapping_method
)
SELECT
 md5('matrix-'||m.relation_type||'-'||m.target_type)::uuid,
 '00000000-0000-0000-0000-000000000303',
 CASE WHEN m.target_type='project' THEN m.target_id END,
 CASE WHEN m.target_type='organization' THEN m.target_id END,
 CASE WHEN m.target_type='founder' THEN m.target_id END,
 CASE WHEN m.target_type='funding_round' THEN m.target_id END,
 CASE WHEN m.target_type='ecosystem' THEN m.target_id END,
 CASE WHEN m.target_type='investor' THEN m.target_id END,
 m.relation_type,'manual_review'
FROM (VALUES
 ('about','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('about','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('about','founder','00000000-0000-0000-0000-000000000203'::uuid),
 ('about','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('about','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('about','investor','00000000-0000-0000-0000-000000000206'::uuid),
 ('mentions','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('related_to','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('founded_by','founder','00000000-0000-0000-0000-000000000203'::uuid),
 ('founder_of','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('founder_of','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('backed_by','investor','00000000-0000-0000-0000-000000000206'::uuid),
 ('backed_by','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('investor_in','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('investor_in','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('investor_in','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('issued_by','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('raised_in','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('member_of','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('operates_in','ecosystem','00000000-0000-0000-0000-000000000205'::uuid)
) AS m(relation_type,target_type,target_id);

-- Approved/rejected decisions require a reviewer identity and timestamp.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,relation_type,mapping_method,mapping_status,reviewer_id,reviewed_at
) VALUES (
 '00000000-0000-0000-0000-000000000602',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000201',
 'about','manual_review','approved',
 '00000000-0000-0000-0000-000000000901',now()
);

DO $$
DECLARE
  v_count integer;
BEGIN
  -- RLS coverage and no anonymous table privileges.
  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public'
    AND c.relname IN ('research_source_records','evidence_source_records',
      'evidence_dossier_mappings','evidence_mapping_source_records')
    AND c.relrowsecurity;
  IF v_count <> 4 THEN RAISE EXCEPTION 'Expected RLS on all four new tables, found %',v_count; END IF;
  IF has_table_privilege('anon','public.research_source_records','SELECT') THEN
    RAISE EXCEPTION 'anon unexpectedly has SELECT';
  END IF;
  IF has_table_privilege('authenticated','public.evidence_dossier_mappings','INSERT') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has direct INSERT';
  END IF;

  -- Duplicate explicit publisher version must fail; NULL versions remain distinct retrieval observations.
  BEGIN
    INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,publisher_record_version,retrieved_at)
    VALUES ('00000000-0000-0000-0000-000000000403',
      '00000000-0000-0000-0000-000000000101','https://example.invalid/record-a','announcement','v1',now());
    RAISE EXCEPTION 'Expected duplicate source-record version rejection';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Allowed rights require a reviewed permission reference.
  BEGIN
    INSERT INTO public.evidence_source_records(id,evidence_id,source_record_id,rights_status)
    VALUES ('00000000-0000-0000-0000-000000000502',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000402','allowed');
    RAISE EXCEPTION 'Expected allowed-rights review metadata rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Excerpts are blocked in v1 until rights are modelled per operation (including retention).
  BEGIN
    INSERT INTO public.evidence_source_records(
      id,evidence_id,source_record_id,excerpt,rights_status,licence_id,rights_reviewer_id,rights_reviewed_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000508',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000402',
      'Synthetic excerpt not retained',
      'allowed','licence-review-001',
      '00000000-0000-0000-0000-000000000901',now()
    );
    RAISE EXCEPTION 'Expected v1 excerpt-retention block';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Every directional relationship must reject semantically invalid target types.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000603',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201','founded_by','manual_review');
    RAISE EXCEPTION 'Expected founded_by -> project rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Exactly one typed target must be present.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,target_investor_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000604',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000206','about','manual_review');
    RAISE EXCEPTION 'Expected multi-target rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Final decision without reviewer metadata must fail.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,relation_type,mapping_method,mapping_status)
    VALUES ('00000000-0000-0000-0000-000000000605',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201','about','manual_review','approved');
    RAISE EXCEPTION 'Expected reviewer metadata rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- A support record attached to a different evidence item must fail composite FK.
  BEGIN
    INSERT INTO public.evidence_mapping_source_records(mapping_id,evidence_id,source_record_id)
    VALUES ('00000000-0000-0000-0000-000000000607',
      '00000000-0000-0000-0000-000000000302',
      '00000000-0000-0000-0000-000000000401');
    RAISE EXCEPTION 'Expected evidence/source membership rejection';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  -- A nonexistent investor must fail the typed target FK.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_investor_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000606',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000299','backed_by','manual_review');
    RAISE EXCEPTION 'Expected investor FK rejection';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;

-- Authenticated role has the research SELECT grant but no policies: zero rows.
SET ROLE authenticated;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.evidence_dossier_mappings;
  IF n <> 0 THEN RAISE EXCEPTION 'RLS fail-closed baseline leaked % mapping rows',n; END IF;
END $$;
RESET ROLE;

-- Service role is a server-only BYPASSRLS role and can see fixture rows.
SET ROLE service_role;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.evidence_dossier_mappings;
  IF n <> 23 THEN RAISE EXCEPTION 'Expected service role to see 23 mappings, saw %',n; END IF;
END $$;
RESET ROLE;

DO $$
BEGIN
  RAISE NOTICE 'PASS: four proposed tables, six typed target FKs, relation matrix, review checks, rights checks, composite support FK, RLS enabled, anon denied, authenticated fail-closed, service-role server access.';
END $$;

ROLLBACK;
)
);
CREATE UNIQUE INDEX research_source_records_uri_version_uidx
  ON public.research_source_records(source_id, canonical_uri, publisher_record_version)
  WHERE publisher_record_version IS NOT NULL;
CREATE UNIQUE INDEX research_source_records_external_id_uidx
  ON public.research_source_records(source_id, external_record_id)
  WHERE external_record_id IS NOT NULL;
CREATE INDEX research_source_records_source_idx ON public.research_source_records(source_id);
CREATE INDEX research_source_records_published_idx ON public.research_source_records(published_at);
CREATE INDEX research_source_records_retrieved_idx ON public.research_source_records(retrieved_at);
CREATE INDEX research_source_records_type_idx ON public.research_source_records(record_type);

CREATE TABLE public.evidence_source_records (
  id uuid PRIMARY KEY,
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE RESTRICT,
  source_record_id uuid NOT NULL REFERENCES public.research_source_records(id) ON DELETE RESTRICT,
  locator text CHECK (locator IS NULL OR char_length(locator) <= 300),
  excerpt text CHECK (excerpt IS NULL), -- v1 fail-closed: no excerpt retention until operation-specific rights scopes exist
  attribution_text text,
  licence_id text,
  rights_status text NOT NULL DEFAULT 'unknown'
    CHECK (rights_status IN ('unknown','review_required','allowed','restricted')),
  rights_reviewed_at timestamptz,
  rights_reviewer_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_source_records_allowed_requires_review
    CHECK (rights_status <> 'allowed' OR (
      licence_id IS NOT NULL AND length(btrim(licence_id)) > 0
      AND rights_reviewed_at IS NOT NULL AND rights_reviewer_id IS NOT NULL
    )),
  CONSTRAINT evidence_source_records_evidence_source_unique UNIQUE (evidence_id, source_record_id)
);
CREATE INDEX evidence_source_records_evidence_idx ON public.evidence_source_records(evidence_id);
CREATE INDEX evidence_source_records_source_idx ON public.evidence_source_records(source_record_id);
CREATE INDEX evidence_source_records_rights_idx ON public.evidence_source_records(rights_status);

CREATE TABLE public.evidence_dossier_mappings (
  id uuid PRIMARY KEY,
  evidence_id uuid NOT NULL REFERENCES public.evidence(id) ON DELETE RESTRICT,
  target_project_id uuid REFERENCES public.projects(id) ON DELETE RESTRICT,
  target_organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  target_founder_id uuid REFERENCES public.founders(id) ON DELETE RESTRICT,
  target_funding_round_id uuid REFERENCES public.funding_rounds(id) ON DELETE RESTRICT,
  target_ecosystem_id uuid REFERENCES public.ecosystems(id) ON DELETE RESTRICT,
  target_investor_id uuid REFERENCES public.investors(id) ON DELETE RESTRICT,
  relation_type text NOT NULL CHECK (relation_type IN (
    'about','mentions','related_to','founded_by','founder_of','backed_by',
    'investor_in','issued_by','raised_in','member_of','operates_in'
  )),
  mapping_status text NOT NULL DEFAULT 'proposed'
    CHECK (mapping_status IN ('proposed','review_required','approved','rejected')),
  mapping_method text NOT NULL
    CHECK (mapping_method IN ('explicit_identifier','manual_review','source_record_reference')),
  mapping_note text CHECK (mapping_note IS NULL OR char_length(mapping_note) <= 1500),
  created_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reviewer_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT evidence_dossier_mappings_exactly_one_target CHECK (
    num_nonnulls(target_project_id,target_organization_id,target_founder_id,
      target_funding_round_id,target_ecosystem_id,target_investor_id) = 1
  ),
  CONSTRAINT evidence_dossier_mappings_relation_target CHECK (
    CASE
      WHEN relation_type IN ('about','mentions','related_to') THEN true
      WHEN relation_type = 'founded_by' THEN target_founder_id IS NOT NULL
      WHEN relation_type = 'founder_of' THEN
        target_project_id IS NOT NULL OR target_organization_id IS NOT NULL
      WHEN relation_type = 'backed_by' THEN
        target_investor_id IS NOT NULL OR target_organization_id IS NOT NULL
      WHEN relation_type = 'investor_in' THEN
        target_project_id IS NOT NULL OR target_organization_id IS NOT NULL
        OR target_funding_round_id IS NOT NULL
      WHEN relation_type = 'issued_by' THEN target_organization_id IS NOT NULL
      WHEN relation_type = 'raised_in' THEN target_funding_round_id IS NOT NULL
      WHEN relation_type IN ('member_of','operates_in') THEN target_ecosystem_id IS NOT NULL
      ELSE false
    END
  ),
  CONSTRAINT evidence_dossier_mappings_review_pair CHECK (
    (mapping_status IN ('approved','rejected')
      AND reviewer_id IS NOT NULL AND reviewed_at IS NOT NULL)
    OR
    (mapping_status IN ('proposed','review_required')
      AND reviewer_id IS NULL AND reviewed_at IS NULL)
  ),
  CONSTRAINT evidence_dossier_mappings_id_evidence_unique UNIQUE (id,evidence_id)
);
CREATE UNIQUE INDEX evidence_mapping_project_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_project_id,relation_type)
  WHERE target_project_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_organization_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_organization_id,relation_type)
  WHERE target_organization_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_founder_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_founder_id,relation_type)
  WHERE target_founder_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_round_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_funding_round_id,relation_type)
  WHERE target_funding_round_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_ecosystem_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_ecosystem_id,relation_type)
  WHERE target_ecosystem_id IS NOT NULL;
CREATE UNIQUE INDEX evidence_mapping_investor_relation_uidx
  ON public.evidence_dossier_mappings(evidence_id,target_investor_id,relation_type)
  WHERE target_investor_id IS NOT NULL;
CREATE INDEX evidence_mapping_evidence_idx ON public.evidence_dossier_mappings(evidence_id);
CREATE INDEX evidence_mapping_status_idx ON public.evidence_dossier_mappings(mapping_status);
CREATE INDEX evidence_mapping_relation_idx ON public.evidence_dossier_mappings(relation_type);

CREATE TABLE public.evidence_mapping_source_records (
  mapping_id uuid NOT NULL,
  evidence_id uuid NOT NULL,
  source_record_id uuid NOT NULL,
  PRIMARY KEY (mapping_id,source_record_id),
  CONSTRAINT evidence_mapping_source_mapping_fk
    FOREIGN KEY (mapping_id,evidence_id)
    REFERENCES public.evidence_dossier_mappings(id,evidence_id) ON DELETE RESTRICT,
  CONSTRAINT evidence_mapping_source_evidence_record_fk
    FOREIGN KEY (evidence_id,source_record_id)
    REFERENCES public.evidence_source_records(evidence_id,source_record_id) ON DELETE RESTRICT
);

-- Every new exposed table starts RLS-enabled. Authenticated SELECT is granted to
-- model the existing internal research read surface, but no policy means fail-closed.
ALTER TABLE public.research_source_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_source_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_dossier_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_mapping_source_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.research_source_records, public.evidence_source_records,
  public.evidence_dossier_mappings, public.evidence_mapping_source_records FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT ON public.research_source_records, public.evidence_source_records,
  public.evidence_dossier_mappings, public.evidence_mapping_source_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_source_records,
  public.evidence_source_records, public.evidence_dossier_mappings,
  public.evidence_mapping_source_records TO service_role;

-- Minimal deterministic fixtures.
INSERT INTO auth.users(id) VALUES
 ('00000000-0000-0000-0000-000000000901'),
 ('00000000-0000-0000-0000-000000000902');
INSERT INTO public.research_sources(id) VALUES ('00000000-0000-0000-0000-000000000101');
INSERT INTO public.projects(id) VALUES ('00000000-0000-0000-0000-000000000201');
INSERT INTO public.organizations(id) VALUES ('00000000-0000-0000-0000-000000000202');
INSERT INTO public.founders(id) VALUES ('00000000-0000-0000-0000-000000000203');
INSERT INTO public.funding_rounds(id) VALUES ('00000000-0000-0000-0000-000000000204');
INSERT INTO public.ecosystems(id) VALUES ('00000000-0000-0000-0000-000000000205');
INSERT INTO public.investors(id) VALUES ('00000000-0000-0000-0000-000000000206');
INSERT INTO public.evidence(id,project_id,source_id,claim) VALUES
 ('00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim A'),
 ('00000000-0000-0000-0000-000000000302','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim B');
INSERT INTO public.evidence(id,project_id,source_id,claim) VALUES
 ('00000000-0000-0000-0000-000000000303','00000000-0000-0000-0000-000000000201','00000000-0000-0000-0000-000000000101','Synthetic evidence claim C');
INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,publisher_record_version,retrieved_at)
VALUES
 ('00000000-0000-0000-0000-000000000401','00000000-0000-0000-0000-000000000101','https://example.invalid/record-a','announcement','v1',now()),
 ('00000000-0000-0000-0000-000000000402','00000000-0000-0000-0000-000000000101','https://example.invalid/record-b','filing',now());
INSERT INTO public.evidence_source_records(id,evidence_id,source_record_id,rights_status)
VALUES ('00000000-0000-0000-0000-000000000501',
 '00000000-0000-0000-0000-000000000301','00000000-0000-0000-0000-000000000401','unknown');

-- Unversioned URI observations are allowed to repeat; retrieval time and internal IDs
-- distinguish observations when the publisher exposes no version identifier.
INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,retrieved_at)
VALUES
 ('00000000-0000-0000-0000-000000000409','00000000-0000-0000-0000-000000000101','https://example.invalid/unversioned','article',now()),
 ('00000000-0000-0000-0000-000000000410','00000000-0000-0000-0000-000000000101','https://example.invalid/unversioned','article',now());

-- Valid investor-directed mapping and a matching support-source link.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_investor_id,relation_type,mapping_method
) VALUES (
 '00000000-0000-0000-0000-000000000601',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000206',
 'backed_by','explicit_identifier'
);
INSERT INTO public.evidence_mapping_source_records(mapping_id,evidence_id,source_record_id)
VALUES ('00000000-0000-0000-0000-000000000601',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000401');

INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,relation_type,mapping_method
) VALUES (
 '00000000-0000-0000-0000-000000000607',
 '00000000-0000-0000-0000-000000000302',
 '00000000-0000-0000-0000-000000000201',
 'about','manual_review'
);

-- Positive database-level coverage of each relationship predicate and target family.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,target_organization_id,target_founder_id,
 target_funding_round_id,target_ecosystem_id,target_investor_id,relation_type,mapping_method
)
SELECT
 md5('matrix-'||m.relation_type||'-'||m.target_type)::uuid,
 '00000000-0000-0000-0000-000000000303',
 CASE WHEN m.target_type='project' THEN m.target_id END,
 CASE WHEN m.target_type='organization' THEN m.target_id END,
 CASE WHEN m.target_type='founder' THEN m.target_id END,
 CASE WHEN m.target_type='funding_round' THEN m.target_id END,
 CASE WHEN m.target_type='ecosystem' THEN m.target_id END,
 CASE WHEN m.target_type='investor' THEN m.target_id END,
 m.relation_type,'manual_review'
FROM (VALUES
 ('about','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('about','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('about','founder','00000000-0000-0000-0000-000000000203'::uuid),
 ('about','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('about','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('about','investor','00000000-0000-0000-0000-000000000206'::uuid),
 ('mentions','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('related_to','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('founded_by','founder','00000000-0000-0000-0000-000000000203'::uuid),
 ('founder_of','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('founder_of','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('backed_by','investor','00000000-0000-0000-0000-000000000206'::uuid),
 ('backed_by','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('investor_in','project','00000000-0000-0000-0000-000000000201'::uuid),
 ('investor_in','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('investor_in','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('issued_by','organization','00000000-0000-0000-0000-000000000202'::uuid),
 ('raised_in','funding_round','00000000-0000-0000-0000-000000000204'::uuid),
 ('member_of','ecosystem','00000000-0000-0000-0000-000000000205'::uuid),
 ('operates_in','ecosystem','00000000-0000-0000-0000-000000000205'::uuid)
) AS m(relation_type,target_type,target_id);

-- Approved/rejected decisions require a reviewer identity and timestamp.
INSERT INTO public.evidence_dossier_mappings(
 id,evidence_id,target_project_id,relation_type,mapping_method,mapping_status,reviewer_id,reviewed_at
) VALUES (
 '00000000-0000-0000-0000-000000000602',
 '00000000-0000-0000-0000-000000000301',
 '00000000-0000-0000-0000-000000000201',
 'about','manual_review','approved',
 '00000000-0000-0000-0000-000000000901',now()
);

DO $$
DECLARE
  v_count integer;
BEGIN
  -- RLS coverage and no anonymous table privileges.
  SELECT count(*) INTO v_count
  FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public'
    AND c.relname IN ('research_source_records','evidence_source_records',
      'evidence_dossier_mappings','evidence_mapping_source_records')
    AND c.relrowsecurity;
  IF v_count <> 4 THEN RAISE EXCEPTION 'Expected RLS on all four new tables, found %',v_count; END IF;
  IF has_table_privilege('anon','public.research_source_records','SELECT') THEN
    RAISE EXCEPTION 'anon unexpectedly has SELECT';
  END IF;
  IF has_table_privilege('authenticated','public.evidence_dossier_mappings','INSERT') THEN
    RAISE EXCEPTION 'authenticated unexpectedly has direct INSERT';
  END IF;

  -- Duplicate explicit publisher version must fail; NULL versions remain distinct retrieval observations.
  BEGIN
    INSERT INTO public.research_source_records(id,source_id,canonical_uri,record_type,publisher_record_version,retrieved_at)
    VALUES ('00000000-0000-0000-0000-000000000403',
      '00000000-0000-0000-0000-000000000101','https://example.invalid/record-a','announcement','v1',now());
    RAISE EXCEPTION 'Expected duplicate source-record version rejection';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Allowed rights require a reviewed permission reference.
  BEGIN
    INSERT INTO public.evidence_source_records(id,evidence_id,source_record_id,rights_status)
    VALUES ('00000000-0000-0000-0000-000000000502',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000402','allowed');
    RAISE EXCEPTION 'Expected allowed-rights review metadata rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Excerpts are blocked in v1 until rights are modelled per operation (including retention).
  BEGIN
    INSERT INTO public.evidence_source_records(
      id,evidence_id,source_record_id,excerpt,rights_status,licence_id,rights_reviewer_id,rights_reviewed_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000508',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000402',
      'Synthetic excerpt not retained',
      'allowed','licence-review-001',
      '00000000-0000-0000-0000-000000000901',now()
    );
    RAISE EXCEPTION 'Expected v1 excerpt-retention block';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Every directional relationship must reject semantically invalid target types.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000603',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201','founded_by','manual_review');
    RAISE EXCEPTION 'Expected founded_by -> project rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Exactly one typed target must be present.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,target_investor_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000604',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201',
      '00000000-0000-0000-0000-000000000206','about','manual_review');
    RAISE EXCEPTION 'Expected multi-target rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- Final decision without reviewer metadata must fail.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_project_id,relation_type,mapping_method,mapping_status)
    VALUES ('00000000-0000-0000-0000-000000000605',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000201','about','manual_review','approved');
    RAISE EXCEPTION 'Expected reviewer metadata rejection';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  -- A support record attached to a different evidence item must fail composite FK.
  BEGIN
    INSERT INTO public.evidence_mapping_source_records(mapping_id,evidence_id,source_record_id)
    VALUES ('00000000-0000-0000-0000-000000000607',
      '00000000-0000-0000-0000-000000000302',
      '00000000-0000-0000-0000-000000000401');
    RAISE EXCEPTION 'Expected evidence/source membership rejection';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  -- A nonexistent investor must fail the typed target FK.
  BEGIN
    INSERT INTO public.evidence_dossier_mappings(id,evidence_id,target_investor_id,relation_type,mapping_method)
    VALUES ('00000000-0000-0000-0000-000000000606',
      '00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000299','backed_by','manual_review');
    RAISE EXCEPTION 'Expected investor FK rejection';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;

-- Authenticated role has the research SELECT grant but no policies: zero rows.
SET ROLE authenticated;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.evidence_dossier_mappings;
  IF n <> 0 THEN RAISE EXCEPTION 'RLS fail-closed baseline leaked % mapping rows',n; END IF;
END $$;
RESET ROLE;

-- Service role is a server-only BYPASSRLS role and can see fixture rows.
SET ROLE service_role;
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM public.evidence_dossier_mappings;
  IF n <> 23 THEN RAISE EXCEPTION 'Expected service role to see 23 mappings, saw %',n; END IF;
END $$;
RESET ROLE;

DO $$
BEGIN
  RAISE NOTICE 'PASS: four proposed tables, six typed target FKs, relation matrix, review checks, rights checks, composite support FK, RLS enabled, anon denied, authenticated fail-closed, service-role server access.';
END $$;

ROLLBACK;
