-- Accelerate the remaining Snapshot and ETHBEAT enrichment queues.
-- Each worker retains its own request pacing and bounded batch size.
-- Snapshot: two windows per run, six runs/hour.
-- ETHBEAT: twenty tasks per run, three runs/hour.

SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname='nexora-snapshot-vote-time-windows-hourly'),
  schedule => '2,12,22,32,42,52 * * * *'
);

SELECT cron.alter_job(
  (SELECT jobid FROM cron.job WHERE jobname='nexora-ethbeat-project-details-daily'),
  schedule => '5,25,45 * * * *'
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname='nexora-snapshot-vote-time-windows-hourly'
      AND schedule='2,12,22,32,42,52 * * * *' AND active
  ) THEN
    RAISE EXCEPTION 'Snapshot recovery schedule is not active at the expected cadence';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname='nexora-ethbeat-project-details-daily'
      AND schedule='5,25,45 * * * *' AND active
  ) THEN
    RAISE EXCEPTION 'ETHBEAT detail schedule is not active at the expected cadence';
  END IF;
END $$;
