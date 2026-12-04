-- Update Snapshot provider notes to describe bounded time-window recovery accurately.
update public.data_providers
set notes = 'Public Hub GraphQL API. Official documentation states a default limit of 60 requests/minute. Sync captures 19 curated major DAO spaces and up to 10 recent proposals per space per daily run. Individual vote records use a separate queue. Snapshot Hub rejects skip values above 5,000, so large proposal histories are recovered through created_gte/created_lt time windows with independent checkpoints; saturated windows are subdivided. Requests are paced at approximately one per second. Coverage is monitored against source vote_count and remains incomplete until stored unique vote IDs meet the expected count.',
    updated_at = now()
where slug = 'snapshot_governance';

select slug,name,access_type,is_active,notes
from public.data_providers
where slug='snapshot_governance';
