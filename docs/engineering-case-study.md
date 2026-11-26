# Queued image workflows: architecture and verification

## Problem

A business needs several image variants and an organized ZIP from one upload. Processing those variants inside a web request couples response time to image size, output count, and external service latency. The application therefore accepts work through an authenticated API and processes it in a separate worker.

## Request and accounting path

```mermaid
flowchart LR
    A[Authenticated upload] --> B[Validate plan and input]
    B --> C[Private source storage and job records]
    C --> D[Reserve usage in Postgres]
    D --> E[BullMQ job]
    E --> F[Sharp worker]
    F --> G[Private ZIP and job status]
    G --> H[Ownership check and signed download]
    E --> I[Terminal failure]
    I --> J[Refund usage]
```

- [Job creation](../app/api/jobs/create/route.ts) checks the authenticated user, plan features and inputs before queueing work. Queue-add failure has a compensating refund path.
- [The SQL schema](../supabase/schema.sql) puts reservations and refunds in a usage ledger. The distinction between aggregate monthly usage and individual ledger records makes accounting inspectable.
- [The worker](../worker/worker.ts) transforms images, packages outputs, updates job status, and handles terminal failures. Running it separately permits worker capacity to change independently of the web application.
- [The billing webhook](../app/api/stripe/webhook/route.ts) verifies the signature and records event IDs. The record is removed on processing failure so a delivery can be retried.

## Trade-offs and remaining work

The database, storage service, and queue do not share one transaction. Compensation handles some failure paths, but an outbox and reconciliation process would provide stronger recovery after crashes between steps. Credit-reservation idempotency should not be confused with exactly-once processing.

In the reviewed worker, the job is set to `processing` before the subsequent `completed` check. That check therefore cannot reliably protect already completed work from reprocessing. Also, staging refunds use `adjust_usage`, which needs separate retry/idempotency review. These are follow-up engineering issues, not claims of verified recovery behavior.

## Local verification

Checked November 26, 2026 on macOS arm64 with Node 24.18.1 and the committed package lock. Source: `8e4b2bace0eefddef66f87a2d3f941e630aeb92e`.

```sh
npm ci --ignore-scripts
npm test
npm run typecheck
npm run validate:schema
```

31 tests passed. Type checking passed. The schema checker found the expected schema declarations. Tests cover plan rules, recipient validation, image transforms, logo transparency, cover naming, listing folders, and preset definitions.

The schema checker reads SQL text; it does not execute a database migration. No live database, Redis worker, Stripe transaction, tenant-isolation exercise, or end-to-end upload was tested. The dependency installation also reported security advisories; passing local tests does not establish deployment readiness.
