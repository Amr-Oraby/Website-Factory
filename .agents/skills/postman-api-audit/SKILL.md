---
name: postman-api-audit
description: Run a single, credit-guarded, resumable audit of a Postman collection against a live REST API using a zero-dependency Node script, producing OpenAPI 3.1, TypeScript types, and domain-split docs under docs/api-audit/ with strict safety guards and zero silent skips.
---

# Postman → `docs/api-audit/` (Credit-Guarded API Audit)

Use this skill whenever the user provides a Postman collection (or workspace) to audit a backend REST API and produce complete, permanent API documentation for frontend development.

> **Stack Scope:** Next.js App Router + TypeScript frontend consuming an external REST API.
> **MCP Tool Discovery:** Postman MCP tool names vary by client. List the available Postman MCP tools **ONCE** at the start of Phase 1 and use only what exists — **never assume tool names**.
> **Core Mission:** Run **ONE** audit, **ONE** time, and produce documentation complete enough that the team never opens Postman again: every endpoint, request shape, response shape, filters, pagination, auth, errors, enums, and quirks — with **zero endpoints skipped**.
> **Core Principle (Credit-Saver):** **The LLM plans and writes. The script executes.** The LLM fetches the collection once via Postman MCP (or optionally via `fetch-collection` if `POSTMAN_API_KEY` is in `.audit/.env`) and writes it directly to disk. `.agents/skills/postman-api-audit/scripts/audit-runner.mjs` runs ALL HTTP calls, variable chaining, mutation variants, schema inference, and doc verification. The LLM **NEVER** calls API endpoints via MCP and **NEVER** opens `.audit/raw/` or `.audit/collection.json` — it reads only compact digests.

---

## Hard Rules (NEVER Violate)

1. **MCP Call Budget (`Target = 1–2` MCP calls: collection, plus environment only if needed; `Hard cap = 6`):**
   - Print `MCP calls: X / 6` immediately after **every** Postman MCP call.
   - **Stop-at-5 Gate:** If the counter reaches `5 / 6`, **STOP** and ask the user for explicit approval before spending call 6.
2. **One-Shot Fetch (MCP-First):**
   - **Primary path (Postman MCP):** Resolve the collection by name, fetch the full collection once (with saved examples included), and save it directly to `.audit/collection.json` in ONE file-write call. Never print it in chat and never re-fetch it. Fetch the environment once (`.audit/environment.json`) **only** if variable values are missing.
   - **Optional shortcut (`fetch-collection`):** Available ONLY if `POSTMAN_API_KEY` already exists in `.audit/.env` (fetches via Postman REST API at 0 MCP calls / 0 LLM tokens).
3. **No Raw Responses in Context:**
   - The runner writes full responses to `.audit/raw/` and prints only one-line progress counts and compact digests.
   - Truncate all arrays to **2 items max** in anything shown to the LLM (digests, summaries, samples).
4. **No Silent Skips (100% Accounting):**
   - Every endpoint MUST end in exactly one honest status:
     - `audited` — ONLY when the happy path returned `2xx` (or expected `3xx`).
     - `documented-only(danger)` — Danger Zone endpoint (never executed).
     - `blocked(<reason + exact action/input the user must provide>)` — e.g. happy path returned `401`/`403`, unresolved `{{var}}`, missing audit-created resource, OTP rejected, or skipped side-effect.
     - `failed(<reason>)` — `404` on an audit-created ID, `5xx`, or network/timeout error.
   - Final coverage MUST print:
     `N / N accounted for (A audited, D documented-only, B blocked, F failed)`
   - If `A + D + B + F !== N`, the runner exits non-zero and the audit is **NOT** done.
5. **Resumable Execution:**
   - Progress persists in `.audit/state.json` after every endpoint.
   - Plain `run` refuses to overwrite an existing `state.json` with results; use `resume` to continue or `run --fresh` (which first attempts cleanup of old audit-created resources, then resets).
6. **Security & Redaction:**
   - **First action before anything else:** ensure `.audit/` is in `.gitignore`.
   - Credentials live **ONLY** in `.audit/.env` (`POSTMAN_API_KEY`, `OTP_CODE`, role credentials). The user fills it themselves; **never** ask the user to paste secrets in chat and **never** echo them.
   - Redact tokens, passwords, API keys, and OTP codes (`<REDACTED>` / `<OTP>`) using whole-word key matching (so `shipping`, `mapping`, `pinned`, `zip_code` are NOT redacted), and mask only real emails and phone numbers in every committed doc under `docs/api-audit/`.
7. **Production Guard (Hostname-Based):**
   - The runner parses `new URL(baseUrl).hostname` and treats a URL as non-production **ONLY** if a hostname label equals `dev|develop|development|staging|stage|test|testing|qa|sandbox|uat|preprod|demo|local|localhost`, or the host is `127.0.0.1` / `::1` / `0.0.0.0` / ends with `.local`, `.test`, or `.localhost`. Ambiguous hosts are treated as production.
   - On production-like URLs, `run` refuses to start until the **user themselves** runs `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs confirm-production` in their terminal.
8. **Destructive Safety (Never Mutate Pre-Existing Data):**
   - Path params NEVER use collection hard-coded IDs or fallback `"1"`.
   - Created resources are tracked per resource type in `state.created[<resourceKey>]` (derived from the first non-`api`, non-version path segment, e.g., `/api/v1/products/{id}` → `products`). Every `2xx` response that creates a resource (including variants) is tracked for cleanup.
   - `PUT`, `PATCH`, and `DELETE` MUST use an ID from `state.created[<same resourceKey>]`. If none exists, the endpoint is marked `blocked(no audit-created <resourceKey> to mutate; its create endpoint failed or does not exist)`.
   - `logout` / `sign-out` / `revoke-token` endpoints run **LAST** (after `DELETE`s) on a throwaway second login so they never kill the primary audit session; if a second login is impossible, they are marked `documented-only(danger)`.
8b. **DANGER ZONE — Documented, NEVER Executed:**
   - Danger endpoints MUST **NEVER** receive an HTTP request — not even a test variant or fake ID. They are documented offline from the collection with status `documented-only(danger)` and `"behavior not verified live"`.
   - Classification rules in `plan`:
     - Path or name matches (case-insensitive, Arabic included): `delete-account`, `account/delete`, `delete-user`, `delete-profile`, `deactivate`, `close-account`, `terminate`, `wipe`, `purge`, `reset-all`, `truncate`, `drop-table`, `drop-database`, whole-word `\bdrop\b` (never `dropdown`/`dropoff`), `delete-all`, `bulk-delete`, `revoke-all`, `logout-all`, `change-password`, `change-email`, `change-phone`, `checkout`, `place-order`, `top-up`, `topup`, `deposit`, `subscribe`, `unsubscribe`, `حذف الحساب`, `حذف_الحساب`, `إلغاء الحساب`.
     - Any `DELETE` on `/me`, `/profile`, `/account`, `/user`, or `/users/{id}` (targeting the audit account or any account not created by the audit).
     - Any endpoint whose request body or description mentions permanent/irreversible deletion.
     - Payment, refund, and money-transfer mutation endpoints.
   - `plan` writes `.audit/danger.json` and displays it under **"Will NOT be executed"**. `config.extraDangerIds` adds to danger; `config.removedDangerIds` removes from danger in `plan` EXCEPT a small hard-coded core denylist (account deletion, change-password/email/phone, payments/refunds/transfers, purge/wipe/truncate) that can **never** be removed.
   - **Pre-Run & Pre-Send Safety Net:** `run` verifies `.audit/danger.json` exists and is newer than `.audit/endpoints.json`, and checks a hard-coded pre-send guard right before every `fetch()`, throwing `BLOCKED_BY_DANGER_GUARD` on match.
9. **Side-Effect Batch Question:**
   - Collect ALL non-danger, non-fixed-OTP side-effect endpoints (real SMS/email sends, outbound webhooks, push notifications) into **one list** and ask the user **ONE** question at the end of Phase 2. Danger endpoints are never part of this question.
10. **No Collection JavaScript Execution:**
    - **NEVER** execute Postman `prerequest` or `test` scripts. Parse them with regex only for `pm.(environment|collectionVariables|variables).set(...)` to learn variable captures, and flag complex scripts under **Known Gaps**.

---

## What the Agent Must NEVER Do

- **NEVER** run `approve` or `confirm-production` commands on the user's behalf — the user MUST type those in their own terminal.
- **NEVER** edit `.audit/config.json` to set `productionConfirmed`, `approved`, or `allowSideEffects` yourself; those come only from the user's terminal commands or explicit user edits.
- **NEVER** read, echo, or paste `.audit/.env` contents, raw tokens, or the OTP value in chat or committed docs.
- **NEVER** open `.audit/raw/*.json` or `.audit/collection.json` in LLM context — read only `.audit/digest/_global.json` and one `.audit/digest/<folder>.json` at a time.
- **NEVER** call backend API endpoints directly via Postman MCP or shell `curl` in a loop.

---

## `.audit/config.json` Schema

| Key | Purpose | Who Sets It |
| :--- | :--- | :--- |
| `baseUrl` | Target API base URL (overrides Postman var) | Agent (from Phase 0 intake) |
| `collectionId` | Postman collection ID for `fetch-collection` | Agent (from Phase 0 intake) |
| `environmentId` | Optional Postman environment ID for `fetch-collection` | Agent (from Phase 0 intake) |
| `authStyle` | `bearer` \| `apikey` \| `basic` \| `cookie` \| `custom` | Agent (from Phase 0 intake) |
| `authHeader` | Custom auth header name (when `authStyle: "custom"`) | Agent (from Phase 0 intake) |
| `authPrefix` | Prefix before token (e.g. `"Bearer"`, `""`) | Agent (from Phase 0 intake) |
| `apiKeyHeader` | API key header name (e.g. `"X-API-Key"`) | Agent (from Phase 0 intake) |
| `locales` | Locales to probe (default `["en", "ar"]`) | Agent (from Phase 0 intake) |
| `maxVariantsPerEndpoint` | Core variant cap per endpoint (default `8`) | Agent (optional) |
| `extraDangerIds` | Additional endpoint IDs to mark danger | User (or Agent only on explicit user request) |
| `removedDangerIds` | Non-core danger IDs removed by user | User (explicit edit only) |
| `allowSideEffects` | `true` to execute non-danger side-effect endpoints | **User only** (explicit edit) |
| `productionConfirmed` | `true` to allow non-GET on production-like URL | **User only** (via `confirm-production`) |

---

## Command Reference (`audit-runner.mjs`)

| Command | Who Runs It | What It Does |
| :--- | :---: | :--- |
| `node ... check-collection` | Agent | Validates `.audit/collection.json` and prints one line (valid JSON, folders, endpoints, saved examples, variables); exits non-zero if invalid or 0 endpoints. |
| `node ... fetch-collection` | Agent | Optional shortcut (only if `POSTMAN_API_KEY` exists in `.audit/.env`): fetches collection (+ optional env) via Postman REST API into `.audit/`. |
| `node ... plan` | Agent | Builds `.audit/endpoints.json`, `.audit/danger.json`, `.audit/plan-approval.json` (`approved: false`), and prints the 4 plan blocks. |
| `node ... approve` | **User only** | Marks `.audit/plan-approval.json` as approved so `run` is unlocked. |
| `node ... confirm-production` | **User only** | Sets `productionConfirmed: true` for production-like base URLs. |
| `node ... run [--only X] [--limit N] [--fresh]` | Agent | Executes bootstrap + ordered audit. Refuses if unapproved or if `state.json` already has results (unless `--fresh`). |
| `node ... resume` | Agent | Continues an interrupted run from `.audit/state.json` without repeating completed endpoints. |
| `node ... cleanup` | Agent | Manually re-runs deletion of audit-created resources tracked in `.audit/state.json`. |
| `node ... analyze` | Agent | Generates `docs/api-audit/openapi.audit.yaml`, `docs/api-audit/api-types.ts`, `.audit/digest/_global.json`, and `.audit/digest/<folder>.json`. |
| `node ... verify-docs` | Agent | Scans `docs/api-audit/**` for leaked OTPs, JWTs, Bearer tokens, `.env` secrets, and unmasked emails/phones; exits non-zero on findings. |
| `node ... status [--json]` | Agent | Prints current progress & coverage (compact JSON with `--json` for cheap polling). |

---

## Fixed OTP Convention (Company Staging/Dev)

On non-production environments (per Rule 7's hostname check), every verification code is always `111111`:
- `.audit/.env` defaults to `OTP_CODE=111111`. The script resolves `{{otp}}`, `{{code}}`, `{{verification_code}}`, and `{{otp_code}}`, **and** overrides hard-coded body fields matching `otp|code|verification_code|pin_code` on non-production.
- Send-OTP endpoints are treated as **SAFE** on non-production (excluded from Rule 9's side-effect prompt).
- **Wrong-Code Test Runs FIRST:** Before verifying with `111111`, the script sends `000000` (max **3** attempts) so it observes the real "invalid code" error and any lockout/rate-limit behavior instead of "already verified".
- **Production Exception:** Disabled on production-like URLs.
- **Rejection Handling:** If `111111` is rejected on non-production, dependent endpoints are marked `blocked(OTP convention not accepted on this environment: provide a valid code)` — never guess other codes.
- **Doc Redaction:** Always write `<OTP>` in `docs/api-audit/`, never the raw digits.

---

## Phases

### Phase 0: Intake (0 MCP Calls)

1. Ensure `.audit/` is in `.gitignore` immediately.
2. Ask the user **once, in a single message** for:
   - **Project / Collection NAME** (the agent will resolve the collection ID via Postman MCP — do **NOT** ask for a Postman API key)
   - **Workspace name or ID** (only if multiple workspaces exist)
   - **Environment name** and **Base URL**
   - **Auth style** (Bearer JWT, API key, Basic, Cookie, Custom header)
   - Whether **secondary role credentials** exist (e.g., `admin` + `customer`)
   - Whether the **staging DB resets** periodically (affects cleanup expectations)
   - **Phone number format** expected by the API (e.g., `+2010...`, `05...`)
3. Create `.audit/config.json` (non-secret settings) and `.audit/.env` with empty keys:
   ```dotenv
   OTP_CODE=111111
   PHONE_PREFIX=+2010
   ACCESS_TOKEN=
   EMAIL=
   PASSWORD=
   SECONDARY_ROLE_EMAIL=
   SECONDARY_ROLE_PASSWORD=
   SECONDARY_ROLE_TOKEN=
   ```
4. Tell the user to fill `.audit/.env` directly and reply **"done"**. Wait for confirmation.

---

### Phase 1: Discovery (MCP-First — Target 1–2 MCP Calls, Hard Cap 6)

*(Optional shortcut: if `POSTMAN_API_KEY` is already present in `.audit/.env`, you may run `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs fetch-collection` instead of MCP.)*

1. **a. List tools once:** Inspect the available Postman MCP tools **ONCE**; never assume tool names.
2. **b. Resolve & fetch once:** Find the collection by name, then fetch it **ONCE** with saved examples included. Print `MCP calls: X / 6` after every call.
3. **c. Save directly:** Write the fetched collection to `.audit/collection.json` in **ONE** file-write call. Never print it in chat and never re-fetch it.
4. **d. Validate with `check-collection`:** Run:
   ```bash
   node .agents/skills/postman-api-audit/scripts/audit-runner.mjs check-collection
   ```
   Confirm the endpoint count and saved-example count are plausible. If the file is truncated or invalid JSON, fetch folder-by-folder (each folder once, merged into `.audit/collection.json`) while staying within the 6-call hard cap.
5. **e. Environment (only if needed):** Fetch the Postman environment **once** and save to `.audit/environment.json` **only** if variable values are missing. Print `MCP calls: X / 6`.
6. **Size warning (> ~150 endpoints):** If `check-collection` reports more than ~150 endpoints, inform the user that the MCP route costs extra tokens and offer the optional `fetch-collection` shortcut (copying the Postman API key already in their MCP config into `.audit/.env`). **Do not block on it** — proceed if they prefer.

---

### Phase 2: Plan (0 MCP Calls — Script `plan`)

1. Run:
   ```bash
   node .agents/skills/postman-api-audit/scripts/audit-runner.mjs plan
   ```
2. Execution order built by `plan`:
   `signup / send-OTP / verify-OTP / login` → `POST creates` → `GETs (lists first, then details)` → `PUT / PATCH` → `DELETE` → `logout / session-revoke` (last).
3. Show the user the 4 plan blocks:
   - **Summary:** Base URL + production-guard status, total endpoints, counts per method, destructive count, estimated HTTP requests.
   - **(a) Will NOT be executed (Danger Zone):** Full `.audit/danger.json` list + reasons.
   - **(b) Detected OTP Flow:** Send/verify endpoints and fixed-OTP status.
   - **(c) Audit Test Account:** Dedicated identity to register via signup so mutations target only its own resources.
   - **(d) Side-Effect Endpoints (ONE batch question):** Non-danger, non-OTP side effects.
4. **Enforceable Approval Gate:** Tell the user to review the plan and run in their own terminal:
   - `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs approve`
   - *(If production-like URL)* `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs confirm-production`
   - *(If they want side-effect endpoints executed)* set `"allowSideEffects": true` in `.audit/config.json`.
   Wait for the user to confirm they have run `approve`.

---

### Phase 3: Run (0 MCP Calls — Smoke Test → Background Full Run)

1. **Smoke test auth first:**
   ```bash
   node .agents/skills/postman-api-audit/scripts/audit-runner.mjs run --only auth
   ```
   Check the one-line summary (`status --json`) to confirm bootstrap, OTP, and login succeeded before running the full collection.
2. **Full run in background (never block a single terminal call):**
   - **Windows PowerShell:**
     ```powershell
     Start-Process -NoNewWindow -FilePath "node" -ArgumentList ".agents/skills/postman-api-audit/scripts/audit-runner.mjs","resume" -RedirectStandardOutput ".audit/run.log" -RedirectStandardError ".audit/run.err.log"
     ```
   - **macOS / Linux:**
     ```bash
     node .agents/skills/postman-api-audit/scripts/audit-runner.mjs resume > .audit/run.log 2>&1 &
     ```
   - Poll `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs status --json` periodically until completed. If interrupted, run `resume`.
3. **What `run` executes per endpoint:**
   - **Core variants (up to 8, capped separately from locale & list probes; every skipped variant logged in `skippedVariants[]`):**
     1. Happy path (valid auth)
     2. No auth (no Authorization header AND no cookie)
     3. Invalid/expired token
     4. Wrong role (using `SECONDARY_ROLE_*` token if configured)
     5. Body validation (all modes: raw JSON, urlencoded, formdata including missing/wrong file, graphql): empty body, missing required fields (individual omissions if ≤ 3), wrong types
     6. Non-existent ID & malformed ID (clearly fake IDs, never matching real data)
     7. Duplicate create (on POST creates)
   - **Locale variants (separate allowance):** `Accept-Language: ar` vs `en` applied AFTER collection headers on both (a) 401 invalid-token and (b) 4xx validation error.
   - **GET list probes (separate allowance):** Pagination params sent individually (`limit=1`, `per_page=1`, oversized limit, page beyond last), collection query params (including disabled ones) with valid/invalid/empty values, and undocumented common params recorded only when body hash or item count changes.
   - **Cleanup:** Runs automatically in `try/finally` matching `resourceKey` (children before parents, never touching danger endpoints); also runnable via `cleanup`.

---

### Phase 4: Analyze (0 MCP Calls — Script `analyze`)

1. Run:
   ```bash
   node .agents/skills/postman-api-audit/scripts/audit-runner.mjs analyze
   ```
2. Produces:
   - `docs/api-audit/openapi.audit.yaml` (full OpenAPI 3.1 with parameters, requestBody, per-status responses, security schemes, envelope components, and `x-audit` extensions)
   - `docs/api-audit/api-types.ts` (unwrapped data types + envelope types, strict enum threshold: ≥ 20 samples, ≤ 10 distinct values, each ≥ 2 occurrences)
   - `.audit/digest/_global.json` (global conventions, envelopes, pagination, deduplicated error catalog, localization diffs, rate limits, issues, observed enums)
   - `.audit/digest/<folder>.json` (compact ≤ ~25 lines per endpoint using one-line field lists; arrays capped at 2 items)

---

### Phase 5: Write the Audit Docs & Verify (0 MCP Calls — LLM Writes)

1. Read `.audit/digest/_global.json` **once** and draft `docs/api-audit/README.md` from `docs/templates/API_AUDIT.md` (filling every section; use `N/A: <reason>` for non-applicable sections, zero `TODO`s remaining).
2. For each folder in `.audit/digest/` (excluding `_global.json`):
   - Read **ONE** `<folder>.json` digest.
   - Immediately write `docs/api-audit/endpoints/<folder>.md` and move on. **Never re-read** finished digests and **never** open `.audit/raw/` or `.audit/collection.json`.
   - Each endpoint entry includes: method + path, purpose, auth + role, params table, request body schema (with tested required/optional), per-status response schema + redacted sample (arrays ≤ 2), observed errors (status, shape, message, trigger), filters/sort/pagination, response time, quirks, and for danger endpoints: **`documented-only(danger) — behavior not verified live`**.
3. Run the secret/PII leak gate:
   ```bash
   node .agents/skills/postman-api-audit/scripts/audit-runner.mjs verify-docs
   ```
   Fix every reported `file:line` finding until `verify-docs` exits `0`.

---

### Phase 6: Handoff (Always Print This Checklist)

- **MCP calls used:** `X / 6` *(0 if `fetch-collection` was used)*
- **Bootstrap result:** Audit identity created/logged in, OTP flow status, roles tested.
- **Coverage:** `N / N accounted for (A audited, D documented-only, B blocked, F failed)`
- **Danger Zone:** `D` endpoints. *"Danger endpoints were never called; their behavior is documented from the collection only."*
- **Blocked endpoints:** Each blocked endpoint with exact reason and what the user must provide (or `None`).
- **Cleanup summary:** Per-resource cleanup results from `state.cleanup`.
- **`verify-docs` result:** `PASS (0 leaks)`
- **Files created:** `docs/api-audit/README.md`, `docs/api-audit/openapi.audit.yaml`, `docs/api-audit/api-types.ts`, and `docs/api-audit/endpoints/*.md`.
- **How feature agents should use this audit:** Read `docs/api-audit/README.md` + **only** their own domain file `docs/api-audit/endpoints/<domain>.md` (and import/reference `docs/api-audit/api-types.ts`).
- **Action required:** **Disable/detach the Postman MCP plugin now** so feature agents read `docs/api-audit/` only.

---

## Failure Playbook

- **Bootstrap failed:** Stop immediately; check `.audit/run.log` for the failing signup/login status, fix credentials or `.audit/.env` (`PHONE_PREFIX`, `EMAIL`, `PASSWORD`), and re-run `run --only auth --fresh`.
- **OTP rejected (`111111` returned 4xx on non-prod):** Dependent endpoints are marked `blocked(OTP convention not accepted...)`. Ask the user for a valid staging OTP or test account token in `.audit/.env`, then `resume`.
- **429 storm:** Runner honors `Retry-After` and throttles `250ms` after retries; if rate limits persist, increase throttle or run domain-by-domain using `run --only <folder>`.
- **Base URL unreachable:** Verify VPN/staging access and `.audit/config.json` `baseUrl`, then `resume`.
- **Collection too large (> 150 endpoints):** Use `run --only <folder>` or `run --limit 40` in batches, polling `status --json` between batches, then run `analyze` once all endpoints are accounted for.
- **Crash or terminal timeout mid-run:** Run `node .agents/skills/postman-api-audit/scripts/audit-runner.mjs status --json` to inspect progress, then `resume`. Run `cleanup` separately if needed.
