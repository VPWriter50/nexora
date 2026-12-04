# ETHBEAT project detail enrichment

## Completed historical queue

The initial detail queue contained 596 tasks across 298 catalogue projects: one contract lookup and one token lookup per project. On 4 December 2026, all 596 tasks reached `completed` with zero failed tasks.

At completion:
- 4,749 contract snapshot rows were stored.
- 3,450 token snapshot rows were stored.
- These are historical snapshot rows, not unique contract or token counts.
- A 404 is treated as endpoint data not available for that project, not a worker failure.

## Ongoing refresh

- The detail worker runs at minutes 5, 25 and 45 UTC.
- Each invocation handles up to 40 queued tasks.
- Requests are paced at approximately one per second.
- The scheduler timeout is 120 seconds.
- New project catalogue records automatically enqueue contract and token tasks.
- Completed or unavailable tasks are eligible for refresh after 30 days.
- Stale running tasks are recovered into retry state.

## CROPS

CROPS reviews are a separate static dataset and are not the same as project contract/token enrichment. A CROPS review is an assessment, not an audit, certification or endorsement. The set of reviewed projects can be attested separately; that does not mean each rating is attested.

## Operational safeguards

All project detail tables remain RLS-enabled and service-role-only. Raw provider payloads and internal identifiers are not exposed to public browser roles. Respect provider rate limits and retain source attribution. See the [official API documentation](https://api.ethbeat.org/docs/) and [CROPS integration guidance](https://ethbeat.org/crops/integrate).
