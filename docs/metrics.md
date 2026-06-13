# Metrics this dashboard reports

This document defines the operational numbers shown in the app. The goal is to
keep every chart and table explainable without turning the project into a full
observability platform.

## Windows

- **Rolling 24h** - primary dashboard window. Most cards and breakdowns use
  requests with `timestamp >= now - 24 hours`.
- **All time** - used for the total logged-call count.
- **Last 7 calendar days** - used for the spend trend.

## Latency

- **latency_ms** - wall-clock time from the proxy starting the upstream request
  to receiving the full upstream response or error.
- **p50_ms** - median latency in the selected window.
- **p95_ms** - 95th percentile latency in the selected window. This is the
  default tail-latency signal used by the dashboard readout.
- **avg_latency_ms** - arithmetic mean latency in the selected window.

## Spend

- **cost_usd** - per request cost computed at log time from upstream token
  usage and the local model-rate table in `src/proxy.ts`.
- **Spend in 24h** - sum of `cost_usd` over the rolling 24h window.
- **Projected monthly** - rolling 24h spend multiplied by 30. This is a rough
  operating-rate estimate, not a forecast.
- **Spend trend** - daily sum of `cost_usd` for the last 7 calendar days.

## Tokens

- **prompt_tokens** - input tokens from the upstream `usage` object.
- **completion_tokens** - output tokens from the upstream `usage` object.
- **total tokens** - prompt plus completion tokens in the selected window.

The dashboard does not estimate tokens locally when the upstream provider omits
usage data.

## Cache

- **cache_hit** - boolean field stored on every call log.
- **cache_hit_rate** - `cache_hits / total_requests` in the selected window.

The current proxy always logs `cache_hit: false` because the cache layer has not
been implemented yet. The schema and dashboard already reserve the metric so the
UI does not need to change when caching lands.

## Reliability

- **error** - text field set when the upstream request fails or returns a
  non-2xx status.
- **error_rate** - `errored_requests / total_requests` in the selected window.
- **Operational readout** - a lightweight status label:
  - `Needs key` when `OPENAI_API_KEY` is missing.
  - `Idle` when the proxy has no calls in the last 24 hours.
  - `Watch` when error rate is at least 5% or p95 latency is at least 5000 ms.
  - `Healthy` otherwise.

## What is deliberately not tracked

- Prompt or response payloads. The dashboard is for operations, not prompt
  debugging.
- Per-user or per-tenant attribution.
- Distributed traces across application services.
- Retry and fallback rates. Those fields should be added when retry/fallback
  behavior is implemented in the proxy.
