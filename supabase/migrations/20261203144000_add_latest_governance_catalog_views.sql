create or replace view public.v_snapshot_latest_proposal_feed with (security_invoker=true) as
select distinct on(proposal_id) proposal_id,space_id,space_name,title,choices,start_at,end_at,snapshot_block,proposal_state,author,source_created_at,scores,scores_by_strategy,scores_total,scores_updated_at,vote_count,network,strategies,source_url,observed_at
from public.snapshot_governance_proposal_snapshots order by proposal_id,observed_at desc;
revoke all on public.v_snapshot_latest_proposal_feed from public,anon,authenticated;
grant select on public.v_snapshot_latest_proposal_feed to service_role;
create or replace view public.v_snapshot_governance_summary with (security_invoker=true) as
select (select count(*) from (select distinct on(space_id) space_id from public.snapshot_governance_space_snapshots order by space_id,observed_at desc) s)::integer as tracked_spaces,
(select count(*) from public.v_snapshot_latest_proposal_feed)::integer as tracked_proposals,
(select count(*) from public.v_snapshot_latest_proposal_feed where proposal_state='active')::integer as active_proposals,
(select max(observed_at) from public.snapshot_governance_proposal_snapshots) as latest_proposal_observation;
revoke all on public.v_snapshot_governance_summary from public,anon,authenticated;
grant select on public.v_snapshot_governance_summary to service_role;
create or replace view public.v_ethbeat_latest_crops_reviews with (security_invoker=true) as
select distinct on(project_id) project_id,project_slug,project_name,in_garden,crops,attestation,attestation_metadata,source_generated_at,source_commit,source_url,observed_at
from public.ethbeat_crops_project_snapshots order by project_id,observed_at desc;
revoke all on public.v_ethbeat_latest_crops_reviews from public,anon,authenticated;
grant select on public.v_ethbeat_latest_crops_reviews to service_role;
create or replace view public.v_ethbeat_crops_summary with (security_invoker=true) as
select count(*)::integer as reviewed_project_count,count(*) filter(where in_garden is true)::integer as in_garden_count,count(*) filter(where in_garden is false)::integer as not_in_garden_count,max(source_generated_at) as source_generated_at,max(observed_at) as latest_observed_at,max((attestation_metadata->'current'->>'revision')::integer) as attestation_revision,max(attestation_metadata->'current'->>'uid') as attestation_uid
from public.v_ethbeat_latest_crops_reviews;
revoke all on public.v_ethbeat_crops_summary from public,anon,authenticated;
grant select on public.v_ethbeat_crops_summary to service_role;
create or replace view public.v_ethbeat_latest_project_contract_catalog with (security_invoker=true) as
select distinct on(project_id,contract_address,coalesce(chain,'')) project_id,project_slug,project_name,contract_name,contract_address,chain,source_url,observed_at
from public.ethbeat_project_contract_snapshots order by project_id,contract_address,coalesce(chain,''),observed_at desc;
revoke all on public.v_ethbeat_latest_project_contract_catalog from public,anon,authenticated;
grant select on public.v_ethbeat_latest_project_contract_catalog to service_role;
create or replace view public.v_ethbeat_latest_project_token_catalog with (security_invoker=true) as
select distinct on(project_id,provider_token_id) project_id,project_slug,project_name,provider_token_id,token_name,token_symbol,source_type,category,price_usd,value_usd,amount,addresses,is_gas_token,is_associated,bridged_using,source_timestamp,source_url,observed_at
from public.ethbeat_project_token_snapshots order by project_id,provider_token_id,observed_at desc;
revoke all on public.v_ethbeat_latest_project_token_catalog from public,anon,authenticated;
grant select on public.v_ethbeat_latest_project_token_catalog to service_role;
create or replace view public.v_tally_latest_governor_catalog with (security_invoker=true) as
select distinct on(governor_id,chain_id) governor_id,governor_name,chain_id,token_stats,proposal_stats,source_url,observed_at from public.tally_governor_snapshots order by governor_id,chain_id,observed_at desc;
revoke all on public.v_tally_latest_governor_catalog from public,anon,authenticated;
grant select on public.v_tally_latest_governor_catalog to service_role;
create or replace view public.v_tally_latest_proposal_catalog with (security_invoker=true) as
select distinct on(proposal_id,chain_id) proposal_id,chain_id,proposal_title,eta,governor_name,vote_stats,source_url,observed_at from public.tally_proposal_snapshots order by proposal_id,chain_id,observed_at desc;
revoke all on public.v_tally_latest_proposal_catalog from public,anon,authenticated;
grant select on public.v_tally_latest_proposal_catalog to service_role;
create or replace view public.v_tally_governance_summary with (security_invoker=true) as
select (select count(*) from public.v_tally_latest_governor_catalog)::integer as tracked_governors,
(select count(*) from public.v_tally_latest_proposal_catalog)::integer as tracked_proposals,
(select max(observed_at) from public.tally_proposal_snapshots) as latest_proposal_observation,
(select is_active from public.data_providers where slug='tally_governance') as provider_active;
revoke all on public.v_tally_governance_summary from public,anon,authenticated;
grant select on public.v_tally_governance_summary to service_role;