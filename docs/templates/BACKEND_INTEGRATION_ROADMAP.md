# Backend Integration Roadmap (`docs/BACKEND_INTEGRATION_ROADMAP.md`)

> **API Reference:** [`docs/api-audit/README.md`](api-audit/README.md) · **Types:** [`docs/api-audit/api-types.ts`](api-audit/api-types.ts)
> **Rule:** Ordered from **easiest (read-only / simple forms)** to **hardest (multi-step financial flows & real-time)**. Check off `[x]` only after `typecheck`, `lint`, `build`, and relevant E2E tests pass.

---

## Stage 1 — Public Read-Only Pages & Catalogs _(Easiest)_

- [ ] **Home Page** (`GET /api/v1/.../home`) — Hero, featured sections, banners (`serverFetch`).
- [ ] **Catalog List, Filters & Detail** (`GET /items`, `GET /items/filters`, `GET /items/{id}`) — URL-synced filters, sorting, pagination.
- [ ] **CMS Pages, Settings & Footer Links** (`GET /general/pages/{type}`, `settings`, `links`) — Sanitize CMS HTML with `sanitize-html`; hide empty settings.

---

## Stage 2 — Simple Forms & Guest Mutations _(Easy)_

- [ ] **Contact Us Form & History** (`POST /contact` with `Idempotency-Key` & `429` handling; signed-in history if supported).
- [ ] **Newsletter / Lead / Inquiry Forms** (if applicable).

---

## Stage 3 — Authentication & Session Lifecycle _(Medium)_

- [ ] **Login & Logout** (`POST /auth/login`, `POST /auth/logout`) — Store JWT in `js-cookie`, handle `403` (incomplete profile vs deactivated) and `429` rate limits.
- [ ] **Registration & OTP Flow** (`POST /auth/register` -> `verify` -> `complete-profile`) — Never store OTP in cookies; replace temporary token on `complete-profile`.
- [ ] **Forgot / Reset Password** (`forgot` -> `verify` -> `reset`).
- [ ] **Token Refresh** (`POST /auth/token/refresh`) — Single-flight refresh + proactive renewal.

---

## Stage 4 — Signed-In User Actions & Profile _(Medium)_

- [ ] **Favourites / Wishlist** (`POST /favourites/{id}`, `GET /favourites`) — Optimistic or confirmed toggles + dedicated page.
- [ ] **Profile Management** (`GET /profile`, `POST /profile/update`, password/phone change, avatar upload, account delete).
- [ ] **In-App Notifications** (`GET /notifications`, `?count=1`, mark read/all, delete, deep-link routing).
- [ ] **Web Push Notifications (FCM)** *(optional)* — Post-login prompt, SW, foreground + background banners, `device_token` sync.

---

## Stage 5 — Payments, Gateways & Wallet _(Medium-Hard)_

- [ ] **Payment Gateways & Verification** (`GET /payment/methods/with-brands`, `POST /payment/verify`, `GET /payment/status/{id}`) — Never show success while `pending`/`processing`.
- [ ] **Wallet Overview, Top-Up & Withdrawals** *(if applicable)* — Balances, ledger, `Idempotency-Key`, single pending withdrawal rule.
- [ ] **Orders / Bookings / My Items** (`GET /orders`, `GET /orders/{id}`).

---

## Stage 6 — Complex Multi-Step Business Flows _(Hard)_

- [ ] _Define project-specific multi-step flows here (e.g., checkout, booking, bidding, settlement, refunds)._

---

## Stage 7 — Real-Time Updates (Socket.IO v4) _(Hardest — Optional)_

- [ ] **Connection & Auth Lifecycle** (`GET /general/realtime/connection`, `connect_error` recovery, account-switch reconnect).
- [ ] **Channel Subscriptions & Ordering** (`subscribe` ack -> REST reload, event deduplication).
- [ ] **Socket-Down REST Polling Fallback** — Keep live screens usable if WebSocket disconnects.
- [ ] **Pending in Backend (Outside Current Contract):**
  - _List any backend gaps explicitly here so frontend stays aligned._
