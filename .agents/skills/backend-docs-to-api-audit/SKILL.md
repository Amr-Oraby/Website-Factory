---
name: backend-docs-to-api-audit
description: Compile backend-provided API documentation (markdown specs, Swagger/OpenAPI JSON/YAML, or handoff docs in backend-api/) into the standardized domain-split docs/api-audit/ structure (README.md, endpoints/<domain>.md, api-types.ts, openapi.audit.yaml) with zero Postman MCP calls.
---

# Backend Docs -> `docs/api-audit/` (`backend-docs-to-api-audit`)

Use this skill whenever the backend team provides **API documentation files** (e.g., `backend-api/*.md`, Swagger/OpenAPI JSON/YAML, or handoff specs) instead of — or ahead of — a Postman collection.

> **Goal:** Normalize messy or multi-file backend docs into the single standardized `docs/api-audit/` contract that every feature agent reads, using **0 Postman MCP calls**.

---

## 1. Inputs & Discovery

1. Locate all backend-provided files (typically under `backend-api/`, `docs/backend/`, or root OpenAPI files).
2. Read the overview/auth/conventions files first, then each domain file.
3. Also read `docs/templates/API_AUDIT.md` so the output matches the exact project template.

---

## 2. Output Structure (Mandatory)

Produce all 4 deliverables under `docs/api-audit/`:

```text
docs/api-audit/
├── README.md                 # Overview, endpoint count table, auth flow, headers, envelope, errors, enums
├── api-types.ts              # Strict TypeScript interfaces for every request/response & enum
├── openapi.audit.yaml        # OpenAPI 3.1 contract covering all endpoints
└── endpoints/
    ├── auth.md               # Domain-split endpoint specs (1 file per domain)
    ├── home.md
    ├── <domain>.md
    └── general.md
```

---

## 3. Rules & Quality Checklist

1. **100% endpoint accounting:** Every endpoint mentioned in the backend docs must appear in `README.md`'s count table, in its `endpoints/<domain>.md` file, in `api-types.ts`, and in `openapi.audit.yaml`.
2. **Explicit status tagging:**
   - Mark endpoints verified via QA/live runs as `audited`.
   - Mark financial/destructive/account-altering endpoints (delete account, payments, withdrawals, deposits, bids) as `documented-only(danger)` unless verified live.
   - Mark endpoints mentioned as "pending/TODO in backend" clearly under a **Pending / Out-of-Contract** section so frontend agents never invent them.
3. **Capture every quirk upfront in `README.md`:**
   - Exact required headers (`Accept`, `Accept-Language`, `user-type`, `Authorization`, `Idempotency-Key` — including where `Idempotency-Key` must **never** be used).
   - Success & error envelopes, pagination `meta`/`links` shape, and `paginate=0` / `per_page` caps.
   - `401` vs `403` (e.g., incomplete profile vs deactivated account), `409` conflict payloads, `422` field error shape, `429` rate-limit rules.
   - Date/time format & timezone (UTC vs local), currency format, and `null` vs omitted fields.
4. **Never guess missing fields:** If a backend doc omits a response schema or enum value, mark it explicitly as `TODO(backend-confirm)` rather than fabricating field names.
5. **Context hygiene:** Add a precedence header in `docs/api-audit/README.md` stating that feature agents must read `README.md` + **only** their own `endpoints/<domain>.md` + `api-types.ts`.
