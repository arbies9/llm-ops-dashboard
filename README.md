# llm-ops-dashboard

A small local proxy and dashboard for the four LLM operations questions teams
usually need answered first:

- Is the feature fast enough?
- How much is it costing?
- Are calls being cached?
- Are upstream errors within budget?

The app accepts OpenAI-shaped chat completion requests at `/api/proxy`,
forwards them to an OpenAI-compatible upstream provider, logs compact
operational metadata to SQLite, and renders the metrics in `/dashboard`.

## What is implemented

- Next.js 15 App Router application
- `POST /api/proxy` endpoint for OpenAI-compatible chat completions
- `GET /api/proxy` discovery response with readiness and upstream details
- SQLite logging through `better-sqlite3`
- Rolling 24h dashboard for calls, p50/p95 latency, spend, token volume,
  cache hit rate, error rate, model breakdowns, route breakdowns, and recent
  calls
- Local-first setup with `.env.local` and a single SQLite file

The proxy does not store prompts or responses. It stores route, model, latency,
token counts, estimated cost, cache flag, and upstream error status.

## Why this exists

Most teams can ship an LLM feature before they can explain whether it is
healthy. This project keeps the first monitoring layer intentionally small:
drop a proxy in front of model calls, log enough metadata to reason about
operations, and avoid pulling in a full observability platform before the app
needs one.

It is not a replacement for Helicone, Langfuse, Portkey, or full distributed
tracing. It is meant to run next to one app while you validate the operating
shape of an LLM feature.

## Architecture

```text
Your app
  |
  v
POST /api/proxy
  |
  | forwards request
  v
OpenAI-compatible provider
  |
  | returns response unchanged
  v
SQLite log: latency, tokens, cost, cache, errors
  |
  v
/dashboard
```

## Local development

Use Node 20 or newer. This repo includes an `.nvmrc` set to Node 22.

```bash
nvm use
npm install
cp .env.example .env.local
npm run dev
```

Then open:

- Overview: `http://localhost:3000`
- Dashboard: `http://localhost:3000/dashboard`
- Proxy endpoint: `http://localhost:3000/api/proxy`

Set `OPENAI_API_KEY` in `.env.local`. `OPENAI_BASE_URL` defaults to
`https://api.openai.com` and can point at another OpenAI-compatible provider.

## Example proxy call

```bash
curl http://localhost:3000/api/proxy \
  -H "content-type: application/json" \
  -d '{
    "model": "gpt-4o-mini",
    "messages": [
      { "role": "user", "content": "Say hello in one sentence." }
    ]
  }'
```

The response is returned from the upstream provider. A compact call record is
written to SQLite and will appear in the dashboard.

## Commands

```bash
npm run dev        # start the local Next.js server
npm run build      # production build
npm run typecheck  # TypeScript validation
npm run lint       # currently aliases TypeScript validation
```

`next lint` is intentionally not used because this Next 15 project does not
include an ESLint setup, and `next lint` opens an interactive migration prompt.

## Project layout

```text
app/                 Next.js pages and API routes
app/api/proxy        Proxy route handler
lib/db.ts            SQLite schema, inserts, summaries, and breakdowns
src/proxy.ts         Provider forwarding and cost estimation
docs/metrics.md      Metric definitions and caveats
```

## Current limitations

- Cost estimation has a small hard-coded model table in `src/proxy.ts`.
- Cache hit logging exists in the schema, but an actual cache layer is still
  planned.
- Anthropic-shaped request support is not implemented yet.
- Alerting and scheduled digests are not implemented yet.

## Roadmap

- Add a model cost table that is easier to update.
- Add an in-memory cache for deterministic requests and display savings.
- Support Anthropic request/response shapes.
- Add Slack/webhook alerting for latency, errors, and daily spend.
- Add Docker and deployment notes.
