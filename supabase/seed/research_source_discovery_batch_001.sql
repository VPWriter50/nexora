-- NEXORA first-party source discovery batch 001.
-- Idempotent seed: source records are registered as first-party references;
-- project claims remain unverified until a human reviewer checks identity and scope.
begin;

insert into public.research_sources
  (source_name, source_type, source_url, publisher, reliability_level, retrieved_at)
values
  ('ether.fi official community resources','Official Website','https://help.ether.fi/en/articles/234983-ether-fi-community-resources','ether.fi Help Center','High',now()),
  ('Uniswap developer documentation source repository','Official Development Repository','https://github.com/Uniswap/docs','Uniswap Labs','High',now()),
  ('Uniswap Labs verified GitHub organization','Official Development Repository','https://github.com/uniswap','Uniswap Labs','High',now()),
  ('Aave official help and developer documentation directory','Official Documentation','https://aave.com/help','Aave','High',now()),
  ('Fluid official links and impersonation guidance','Official Announcement','https://fluid-support.zendesk.com/hc/en-us/articles/29380262202652-Official-Fluid-links-impersonation-and-Discord-bans','Fluid Support','High',now()),
  ('SUN.io official platform overview','Official Documentation','https://docs.sun.io/get-started/overview/','SUN.io','High',now()),
  ('SUN.io SunSwap protocol overview','Official Technical Documentation','https://docs.sun.io/trade/sunswap/overview/','SUN.io','High',now()),
  ('Lombard official protocol documentation','Official Documentation','https://docs.lombard.finance/','Lombard Finance','High',now()),
  ('Lombard Finance official GitHub organization','Official Development Repository','https://github.com/lombard-finance','Lombard Finance','High',now()),
  ('Frax Finance official GitHub organization','Official Development Repository','https://github.com/fraxfinance','Frax Finance','High',now()),
  ('Frax Finance documentation repository','Official Development Repository','https://github.com/FraxFinance/docs','Frax Finance','High',now())
on conflict (source_url) do nothing;

with mappings(project_slug,source_url,claim,evidence_type,notes) as (
 values
 ('dl-uniswap-v2','https://github.com/Uniswap/docs','The Uniswap Labs developer documentation repository states that its documentation covers Uniswap protocol versions V2, V3 and V4. This establishes the scope described by the documentation repository, not deployment status, security or current product availability.','official_source','Unverified first-party documentation-scope observation. Confirm project-version mapping and current documentation scope before promotion.'),
 ('dl-uniswap-v3','https://github.com/Uniswap/docs','The Uniswap Labs developer documentation repository states that its documentation covers Uniswap protocol versions V2, V3 and V4. This establishes the scope described by the documentation repository, not deployment status, security or current product availability.','official_source','Unverified first-party documentation-scope observation. Confirm project-version mapping and current documentation scope before promotion.'),
 ('dl-uniswap-v4','https://github.com/Uniswap/docs','The Uniswap Labs developer documentation repository states that its documentation covers Uniswap protocol versions V2, V3 and V4. This establishes the scope described by the documentation repository, not deployment status, security or current product availability.','official_source','Unverified first-party documentation-scope observation. Confirm project-version mapping and current documentation scope before promotion.'),
 ('dl-sunswap-v2','https://docs.sun.io/get-started/overview/','SUN.io official documentation describes the platform as including SunSwap versions V1, V2, V3 and V4. This records the documentation publisher stated scope, not independent validation of deployments or usage.','official_source','Unverified first-party documentation-scope observation. Confirm version-specific deployment and project identity before promotion.'),
 ('dl-sunswap-v3','https://docs.sun.io/get-started/overview/','SUN.io official documentation describes the platform as including SunSwap versions V1, V2, V3 and V4. This records the documentation publisher stated scope, not independent validation of deployments or usage.','official_source','Unverified first-party documentation-scope observation. Confirm version-specific deployment and project identity before promotion.'),
 ('dl-sunswap-v4','https://docs.sun.io/get-started/overview/','SUN.io official documentation describes the platform as including SunSwap versions V1, V2, V3 and V4. This records the documentation publisher stated scope, not independent validation of deployments or usage.','official_source','Unverified first-party documentation-scope observation. Confirm version-specific deployment and project identity before promotion.'),
 ('dl-lombard-btc-b','https://docs.lombard.finance/','Lombard official documentation identifies LBTC and BTC.b among its Bitcoin-related products and describes its protocol and integration documentation. This records the publisher stated product scope, not independent validation of reserves, security or performance.','official_source','Unverified first-party documentation-scope observation. Independently validate product identifiers, contracts and reserve claims before promotion.'),
 ('dl-lombard-lbtc','https://docs.lombard.finance/','Lombard official documentation identifies LBTC and BTC.b among its Bitcoin-related products and describes its protocol and integration documentation. This records the publisher stated product scope, not independent validation of reserves, security or performance.','official_source','Unverified first-party documentation-scope observation. Independently validate product identifiers, contracts and reserve claims before promotion.')
),
resolved as (
 select p.id project_id,s.id source_id,m.claim,m.evidence_type,m.notes
 from mappings m
 join public.projects p on p.slug=m.project_slug
 join public.research_sources s on s.source_url=m.source_url
)
insert into public.evidence
  (project_id,source_id,claim,evidence_type,verification_status,analyst_notes)
select r.project_id,r.source_id,r.claim,r.evidence_type,'unverified',r.notes
from resolved r
where not exists (
  select 1 from public.evidence e
  where e.project_id=r.project_id
    and e.source_id=r.source_id
    and e.claim=r.claim
);

commit;
