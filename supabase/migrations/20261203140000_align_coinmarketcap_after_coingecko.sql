-- Run CoinMarketCap two minutes after the CoinGecko daily schedule.
-- CoinGecko is scheduled for 00:15 UTC; CMC is scheduled for 00:17 UTC.
select cron.alter_job(6, schedule := '17 0 * * *');