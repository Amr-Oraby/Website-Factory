---
name: browser-api-audit
description: Browser-based API audit (Playwright library, zero-dependency Node runner) for sites with no Postman collection. Discovers endpoints from live UI network traffic and public JS bundles on a staging site, exercises reads plus an approved write batch, and produces OpenAPI 3.1, TypeScript types, and domain-split docs under docs/api-audit/ with strict safety guards and zero silent skips.
---

# Browser -> `docs/api-audit/` (Playwright API Audit)

Use when the backend has no Postman collection and the running website is the only source of truth.

> **Core Principle:** The LLM plans/writes; a zero-dependency Node/Playwright script executes. All HTTP/UI calls write redacted raw traffic to `.audit/raw/`, persist resumable state to `.audit/state.json`, and generate `docs/api-audit/README.md`, `openapi.audit.yaml`, `api-types.ts`, and `endpoints/<domain>.md`. Never print raw responses in chat — show compact digests only.

## Hard Rules

1. **Never modify project source code.** Allowed writes only: `.gitignore` (`.audit/` entry), `.audit/`, `docs/api-audit/`, and the runner script. Refuse to run unless `.audit/` is in `.gitignore`.
2. **Credentials only from `.audit/.env`** (`SITE_URL`, `API_BASE_URL`, `PHONE`/`EMAIL`, `PASSWORD`, `OTP_CODE`). Never print values; redact tokens, passwords, OTPs, emails, phones, national IDs, cookies, and `Authorization` headers everywhere.
3. **Production guard:** hosts matching `dev|staging|test|qa|sandbox|uat|demo|local|localhost` are non-production. Otherwise require `.audit/production-confirmed.json` created only after explicit user confirmation.
4. **Danger Zone — documented, NEVER executed** (`documented-only(danger)`): delete/deactivate account, change password/email/phone, purge/truncate, checkout, place-order, payments/refunds/transfers, wallet top-up/withdraw, deposits, bid placement, subscriptions, forgot-password, OTP resend, register, and any irreversible action. Logout is executed only as the very last step.
5. **Side-effect batch needs explicit user decisions:** favourite add/remove, notification mark-read, single contact form test, or same-value profile update require explicit user approval. Unapproved writes end as `blocked(scope-not-approved)`.
6. **Mutation safety:** PUT/PATCH/DELETE only on resources created during the audit (tracked in `state.created`), plus explicitly approved own-account actions. Pre-existing catalogue data is strictly read-only.
7. **100% accounting:** every discovered endpoint ends in one status — `audited`, `documented-only(danger)`, `blocked(<reason>)`, or `failed(<reason>)`. Final line: `N / N accounted for (A audited, D documented-only, B blocked, F failed)`.
8. **Resumable:** persist progress in `.audit/state.json` after every step (`run --fresh` vs `resume`).

## Method (Runner Phases)

- **A. Auth:** direct login once to acquire Bearer token + one UI login to learn storage/cookie key names and any OTP step. Never loop on login failures.
- **B. JS discovery (GET only):** fetch public script bundles from the site/login pages and extract `/api/...` path strings with nearby method/payload-key context.
- **C. UI walk:** GET navigation across main routes + filter drawer inspection + explicitly approved benign UI actions. Never click danger buttons.
- **D. Direct reads + variants:** for every GET endpoint — happy path, no-auth, invalid token, pagination/validation edge cases, discovered filters, `ar`/`en` locales, and non-existent ID.
- **E. Approved writes:** only per user decisions, with cleanup where allowed.
- **F. Logout last**, then classify remaining endpoints and generate `docs/api-audit/`.

## Outputs

- `.audit/raw/*.json` — redacted raw request/response records (gitignored).
- `.audit/state.json` — resumable audit state (gitignored).
- `docs/api-audit/README.md` — summary, auth/envelope/pagination, accounting, Danger Zone list.
- `docs/api-audit/openapi.audit.yaml` — OpenAPI 3.1 inferred from live responses.
- `docs/api-audit/api-types.ts` — TypeScript interfaces inferred from live responses.
- `docs/api-audit/endpoints/<domain>.md` — per-domain detail, variants, and field tables.
