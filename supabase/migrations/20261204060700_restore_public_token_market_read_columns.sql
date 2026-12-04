-- Restore the exact public columns used by the static NEXORA frontend.
-- RLS stays enabled; existing anonymous SELECT policies continue to govern rows.
GRANT SELECT (id, name, category, gecko_id, token_symbol)
ON TABLE public.ecosystems TO anon;

-- Allows the frontend to filter snapshots to the approved CoinGecko provider.
-- No raw_payload, provider secrets, or other provider metadata is exposed.
GRANT SELECT (provider_id)
ON TABLE public.token_market_snapshots TO anon;

DO $$
BEGIN
  IF NOT has_column_privilege('anon', 'public.ecosystems', 'id', 'SELECT')
     OR NOT has_column_privilege('anon', 'public.ecosystems', 'name', 'SELECT')
     OR NOT has_column_privilege('anon', 'public.token_market_snapshots', 'provider_id', 'SELECT') THEN
    RAISE EXCEPTION 'Public NEXORA market read-column grants are incomplete';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.ecosystems'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.tokens'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.token_market_snapshots'::regclass) THEN
    RAISE EXCEPTION 'RLS must remain enabled on all public market tables';
  END IF;
END $$;
