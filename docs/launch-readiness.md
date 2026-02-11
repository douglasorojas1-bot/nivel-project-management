# Launch Readiness Runbook

This is the minimum pre-launch checklist for burst traffic safety.

## 1) Environment defaults to review

Set these in production (or accept defaults if they fit your traffic):

- `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX`
- `PROJECT_LIST_RATE_LIMIT_WINDOW_MS` / `PROJECT_LIST_RATE_LIMIT_MAX`
- `PROJECT_LIST_CACHE_TTL_MS` / `PROJECT_LIST_CACHE_MAX_ENTRIES`
- `MAX_SSE_CLIENTS_TOTAL` / `MAX_SSE_CLIENTS_PER_PROJECT`
- `PERFORMANCE_LOG_INTERVAL_MS`
- `HEALTH_TOKEN` (recommended for `/health/perf`)

## 2) Run static checks

```bash
npm run check
```

## 3) Run load gate (authenticated)

```bash
BASE_URL="http://localhost:5000" \
LOAD_EMAIL="your-user@example.com" \
LOAD_PASSWORD="your-password" \
LOAD_DURATION_SECONDS=60 \
LOAD_CONCURRENCY=20 \
npm run load:check
```

Dry-run config check:

```bash
LOAD_DRY_RUN=1 npm run load:check
```

Pass criteria (script-enforced):

- zero request failures
- p95 latency <= 1500ms

## 4) Observe health telemetry

Basic:

```bash
curl -s "http://localhost:5000/health"
```

Performance (token optional in non-sensitive environments, recommended in prod):

```bash
curl -s -H "x-health-token: $HEALTH_TOKEN" "http://localhost:5000/health/perf"
```

Look for:

- `memory.rss` and `memory.heapUsed` staying stable
- `sse.total` not approaching the configured connection limits

## 5) Launch-day rollback triggers

Rollback immediately if any of these persist for 3-5 minutes:

- repeated 5xx from `/api/projects` or dashboards
- p95 latency > 2s under normal traffic
- memory growth without recovery between GC cycles
- SSE saturation errors (`503` capacity reached)

## 6) Fast rollback path

- Revert latest deployment to previous known-good image/commit
- Keep DB schema in place (backward-compatible for current changes)
- Disable heavy marketing push while root cause is investigated
