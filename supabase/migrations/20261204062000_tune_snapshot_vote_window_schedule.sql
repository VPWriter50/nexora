-- Keep the time-window recovery worker below Edge Function execution limits.
-- The worker now handles two windows per invocation and runs three times per hour.
do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'nexora-snapshot-vote-time-windows-hourly';

  if v_job_id is not null then
    perform cron.alter_job(v_job_id, schedule => '10,30,50 * * * *');
  end if;
end
$$;
