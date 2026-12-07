# API Audit Report (`docs/api-audit/README.md`)

> **Rule:** Every section below must be populated from `.audit/digest/_global.json` and folder digests. Any section that does not apply to this API MUST state `N/A: <reason>` — never leave `TODO` in the final report.

> **Base URL:** `TODO`
> **Environment:** `TODO` <!-- dev | staging | test | localhost -->
> **Date:** `TODO`
> **MCP Calls Used:** `TODO / 6` <!-- 0 / 6 when fetched via fetch-collection -->
> **Coverage:** `TODO / TODO accounted for (TODO audited, TODO documented-only, TODO blocked, TODO failed)`
> **Roles Tested:** `TODO` <!-- e.g. guest, customer, admin -->
> **Detected Locales:** `TODO` <!-- only locales actually returned by the API -->
> **Precedence:** Single source of truth for backend endpoints, schemas, auth, errors, enums, and quirks. Feature agents MUST read this file + **only** their own domain file under `docs/api-audit/endpoints/<folder>.md` (and `docs/api-audit/api-types.ts`) — NEVER call Postman MCP.

---

## 1. Overview

### Endpoint Count by Folder & Method
| Folder / Domain | GET | POST | PUT | PATCH | DELETE | Total | Domain File |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `TODO` | `0` | `0` | `0` | `0` | `0` | `0` | [`endpoints/TODO.md`](endpoints/TODO.md) |
| **Total** | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** | **`0`** | — |

### Audit Status Summary
| Status | Count | Notes |
| :--- | :---: | :--- |
| `audited` | `TODO` | Happy path returned 2xx/expected 3xx live |
| `documented-only(danger)` | `TODO` | Never executed; documented from collection only |
| `blocked(...)` | `TODO` | Missing preconditions, auth/permission, or user input (see Section 8) |
| `failed(...)` | `TODO` | Network, timeout, 404 on audit ID, or 5xx failure |

---

## 2. Auth Flow

- **Auth Style:** `TODO` <!-- Bearer JWT | API Key | Basic | Cookie | Custom Header -->
- **Signup / OTP / Login Sequence:**
  1. **Register:** `POST /TODO` — Request & redacted response shape (use `<OTP>` for any verification code, never the raw code).
  2. **Send / Verify OTP:** `POST /TODO` — Staging convention `<OTP>` accepted? `TODO`
  3. **Login:** `POST /TODO` — Request & redacted response shape.
- **Token Location & Format:** `TODO` <!-- e.g. data.access_token (JWT) or Set-Cookie session -->
- **Token Lifetime & Refresh Mechanism:** `TODO` <!-- e.g. 60m access, POST /auth/refresh -->
- **Required Headers on Every Request:** `TODO` <!-- e.g. Authorization: Bearer <REDACTED>, Accept: application/json, Accept-Language -->
- **401 vs. 403 Behavior:**
  - `401 Unauthorized`: `TODO` <!-- exact response shape & when triggered -->
  - `403 Forbidden`: `TODO` <!-- wrong role / unverified account behavior -->
- **Wrong-Code & Lockout Behavior (`000000` tested before valid verify, max 3 attempts):**
  - Validation error shape: `TODO`
  - Lockout / rate-limit threshold observed: `TODO`

---

## 3. Global Conventions

- **Success Envelope:** `TODO` <!-- e.g. { status, message, data, meta } or bare payload -->
- **Error Envelope:** `TODO` <!-- e.g. { message, errors: { field: [msg] } } -->
- **Pagination Style & Exact Field Names:** `TODO` <!-- page/limit vs. cursor; exact query params + response meta fields -->
- **Sort & Filter Query Conventions:** `TODO` <!-- e.g. sort=created_at&order=desc, filter[status]=active -->
- **Date & Number Formats:** `TODO` <!-- ISO-8601 UTC vs. timestamps; prices as number vs. decimal string -->
- **ID Format:** `TODO` <!-- UUID v4 | auto-increment integer | Mongo ObjectId -->
- **Null vs. Missing Field Behavior:** `TODO` <!-- whether empty values are returned as null, "", or omitted -->

---

## 4. Error Catalog

| HTTP Status | Error Code / Type | Sample Message | Trigger Condition | Example Endpoints | Recommended Frontend Handling |
| :---: | :--- | :--- | :--- | :--- | :--- |
| `400` | `TODO` | `TODO` | `TODO` | `TODO` | `TODO` |
| `401` | `TODO` | `TODO` | `TODO` | `TODO` | Clear session & redirect to login |
| `403` | `TODO` | `TODO` | `TODO` | `TODO` | Show permission error / fallback UI |
| `404` | `TODO` | `TODO` | `TODO` | `TODO` | Render not-found / empty state |
| `422` | `TODO` | `TODO` | `TODO` | `TODO` | Map field errors to form inputs + show feedback |
| `429` | `TODO` | `TODO` | `TODO` | `TODO` | Honor `Retry-After` and display rate-limit notice |
| `500` | `TODO` | `TODO` | `TODO` | `TODO` | Show generic error message + retry |

---

## 5. Localization

- **Locale Selection Mechanism:** `TODO` <!-- Accept-Language header vs. ?lang= query param -->
- **Detected Locales Actually Returned:** `TODO` <!-- NEVER assume a locale the API does not return -->
- **Localized Error Messages:** `TODO` <!-- whether 401/422 messages differ between ar and en -->
- **Localized Data Field Pattern:** `TODO` <!-- single localized field via header vs. name_ar / name_en pairs -->
- **Arabic UTF-8 Round-Trip:** `TODO` <!-- verified clean UTF-8 vs. mojibake / escaped unicode -->

---

## 6. Numerals & Formats

- **Digit System by Locale:** `TODO` <!-- Western (0-9) vs. Arabic-Indic (٠-٩) -->
- **Currency Format:** `TODO` <!-- minor units vs. decimal number vs. formatted string + currency code -->
- **Date & Timezone Format by Locale:** `TODO` <!-- ISO-8601 UTC, local offset, localized human string -->

---

## 7. Enums & Constants

> Only fields meeting the strict observation threshold (≥ 20 non-null samples, ≤ 10 distinct values, each appearing ≥ 2 times) are listed as verified enums; smaller-sample values are noted explicitly.

| Domain / Field | Observed Values | Sample Count | Notes |
| :--- | :--- | :---: | :--- |
| `TODO` | `TODO` | `TODO` | `TODO` <!-- e.g. order status, user role, category type --> |

---

## 8. Rate Limits & Throttling

- **Rate-Limit Headers Seen:** `TODO` <!-- e.g. X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset -->
- **Observed `429` Behavior:** `TODO` <!-- status, body shape, endpoints that triggered 429 -->
- **`Retry-After` Header Format & Handling:** `TODO` <!-- seconds vs. HTTP-date; recommended backoff -->

---

## 9. File Uploads

| Endpoint | Field Name(s) | Accepted Types / Sizes Observed | Error Shape (Missing / Wrong Type) |
| :--- | :--- | :--- | :--- |
| `TODO` | `TODO` | `TODO` | `TODO` |

---

## 10. Endpoint Index

| Domain / Folder | Endpoints | Status Breakdown | File |
| :--- | :---: | :--- | :--- |
| `TODO` | `0` | `0 audited, 0 danger, 0 blocked, 0 failed` | [`endpoints/TODO.md`](endpoints/TODO.md) |

---

## 11. Issues Found

| Severity | Endpoint | Category | Details |
| :---: | :--- | :--- | :--- |
| `High` | `TODO` | Missing Auth (`2xx` with no auth) / Sensitive Data Leak / Wrong Status (`200` on error) | `TODO` |
| `Medium` | `TODO` | Missing Validation / Envelope Inconsistency / Undocumented Fields | `TODO` |
| `Low` | `TODO` | Naming or Casing Inconsistency / Slow Endpoint (`> 1000ms`) | `TODO` |

---

## 12. Blocked / Known Gaps

### Blocked Endpoints
| Endpoint | Method | Reason | Exactly What Is Needed to Unblock |
| :--- | :---: | :--- | :--- |
| `TODO` | `TODO` | `TODO` | `TODO` |

### Inferred vs. Observed & Unparsed Scripts
- **Inferred (not directly observed live):** `TODO`
- **Complex Postman scripts not parsed by regex:** `TODO`

---

## 13. Danger Zone (Documented, Not Executed)

> **Notice:** Danger endpoints were never called; their behavior is documented from the collection only.

| Endpoint | Method | Why Classified Danger | Documented Request Shape | Saved-Example Response | Verification Status |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `TODO` | `TODO` | `TODO` | `TODO` | `TODO` | Behavior not verified live |

---

## 14. Frontend Integration Notes

- **HTTP Client / Fetch Wrapper:** `TODO` <!-- e.g. shared client/server fetch helpers, base URL injection, Accept-Language header, empty 204 handling, structured error throwing -->
- **Token & Session Storage:** `TODO` <!-- e.g. cookie or secure storage strategy, SameSite policy, guest token handling if supported -->
- **Token Refresh Strategy:** `TODO` <!-- e.g. single-flight refresh on 401 with queued retries vs. immediate session clear + login redirect -->
- **Pagination & Query Hook Shape:** `TODO` <!-- e.g. query key structure, URL searchParam sync, response meta/cursor mapping -->
- **Form & Error Mapping:** `TODO` <!-- e.g. mapping 422 field errors to form state and surfacing global messages via toast/notifications -->
- **Generated Artifacts:**
  - OpenAPI 3.1 Spec: [`openapi.audit.yaml`](openapi.audit.yaml)
  - TypeScript Types: [`api-types.ts`](api-types.ts)
