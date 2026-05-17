# Metrics this dashboard reports

A short spec for what each metric means and how it's computed. Keeping this
explicit so the dashboard doesn't drift into "numbers that look smart but
nobody can explain."

## Latency

- **p50_ms** — median wall-clock latency from request hitting the proxy to
  full response returned. Excludes time spent in the caller's network.
- **p95_ms** — 95th percentile, same window. This is the number to put in
  SLOs; the average will lie to you.
- **bucketing** — per (route, model) per 5-minute window.

## Spend

- **cost_usd** — per request, computed at log time from a model-rate table
  (`docs/model-costs.md`, TBD). Token counts come from the upstream
  `usage` field, not estimated.
- **daily_burn** — sum of cost_usd in a rolling 24h window.
- **projected_monthly** — daily_burn × 30. Not a forecast, just a
  back-of-envelope.

## Cache

- **hit_rate** — `cache_hits / total_requests` per route. Cache key is
  `sha256(model + JSON.stringify(messages))`. Anything with temperature
  > 0 bypasses cache.
- **savings_usd** — sum of cost_usd that *would have been* incurred had
  the cache missed. (Estimated using the avg cost of misses on that
  route.)

## Reliability

- **error_rate** — `errors / total_requests`. 4xx and 5xx from upstream
  count; user-aborted requests do not.
- **retry_rate** — fraction of requests that needed ≥1 retry to succeed.
- **fallback_rate** — fraction that fell back to a secondary model after
  retries exhausted (once v0.4 ships).

## What we deliberately don't track (yet)

- Per-user / per-tenant attribution — out of scope for v1.
- Full prompt/response payloads — privacy-hostile by default. The
  dashboard is for ops, not debugging.
- Distributed traces — single proxy hop only.
