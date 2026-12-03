CREATE TABLE IF NOT EXISTS public.global_market_metrics_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id uuid NOT NULL REFERENCES public.data_providers(id) ON DELETE RESTRICT,
  metric_name text NOT NULL CHECK (
    metric_name IN (
      'tracked_chain_tvl_sum_usd',
      'stablecoin_circulating_supply_usd',
      'dex_volume_latest_daily_usd',
      'stablecoin_asset_count',
      'tracked_chain_count'
    )
  ),
  metric_value numeric NOT NULL CHECK (metric_value >= 0),
  metric_unit text NOT NULL DEFAULT 'USD',
  observed_at timestamptz NOT NULL DEFAULT now(),
  source_url text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_global_market_metrics_name_observed
  ON public.global_market_metrics_snapshots (metric_name, observed_at DESC);

CREATE INDEX IF NOT EXISTS idx_global_market_metrics_provider_observed
  ON public.global_market_metrics_snapshots (provider_id, observed_at DESC);

ALTER TABLE public.global_market_metrics_snapshots ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.global_market_metrics_snapshots FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.global_market_metrics_snapshots TO service_role;

COMMENT ON TABLE public.global_market_metrics_snapshots IS
  'Backend-only historical global market aggregates from approved public data providers. Not exposed through the public Data API.';
