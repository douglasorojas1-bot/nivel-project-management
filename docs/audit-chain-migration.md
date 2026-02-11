# Audit Chain Migration and Verification

This runbook applies and verifies the audit chain schema updates:

- `audit_log.prev_hash`
- `audit_log.entry_hash`
- `audit_log.chain_version`

## 1) Apply schema changes

From project root:

```bash
npm run db:push
```

This project uses Drizzle push-based schema sync (configured in `drizzle.config.ts`), so this is the canonical migration step.

## 2) Confirm columns exist

Run in PostgreSQL:

```sql
select
  column_name,
  data_type,
  is_nullable
from information_schema.columns
where table_name = 'audit_log'
  and column_name in ('prev_hash', 'entry_hash', 'chain_version')
order by column_name;
```

Expected:
- `prev_hash`: nullable text
- `entry_hash`: nullable text
- `chain_version`: nullable integer

## 3) Verify chain integrity

Use either endpoint:

- Entity-scoped (existing behavior): `GET /api/audit-logs/verify?entityType=Project&entityId=123`
- Global (admin only): `GET /api/audit-logs/verify/global`

Optional range filters:

- `startId=<positive integer>`
- `endId=<positive integer>`
- `maxErrors=<1..5000>` (optional cap for response payload size)

## 4) Interpret pre-chain entries

Verification responses now include:

- `integrityScope`: `full`, `partial`, or `none`
- `preChainEntries`: count of legacy records without hash metadata
- `totalErrors`: full number of detected issues before truncation
- `errorsTruncated`: whether the returned `errors` array was capped
- `notes`: operator-facing interpretation of legacy coverage

Semantics:

- `full`: all checked entries are hash-linked and verified.
- `partial`: hash-linked entries verified, but legacy pre-chain entries also exist.
- `none`: no hash-linked entries in scope (legacy-only or empty scope).
