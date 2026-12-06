# Core Feature Module Reference Specs (Read On Demand)

> **When to read:** Building one of the 6 standard storefront/service modules (`auth`, `home`, `catalog`, `cart`/`checkout`, `profile`, `notifications`).
> Read [docs/api-audit/](../api-audit/) and `DESIGN.md` first for exact endpoints, payloads, and UI tokens.

---

## 1. Auth (`features/auth/`)
- **Scope:** Login, Register, OTP / Forgot & Reset Password, Protected Routes.
- **Rules:**
  - Validate forms with `react-hook-form` + `zod` (`schemas.ts`).
  - Call backend via `apiClient("auth/...", { method: "POST", body, skipAuthRedirect: true })`.
  - On login/verify success, call `setAuthSession(token, user)` from `@/lib/api/cookies`.
  - On logout, call `clearAuthSession()` and clear React Query user cache.
  - Keep protected route prefixes synced in `proxy.ts` (`PROTECTED_PREFIXES`).

## 2. Home & Static (`features/home/`, `features/static/`)
- **Scope:** Hero, Category/Service Grid, Featured Slider, Testimonials, About / Terms / Privacy / Contact.
- **Rules:**
  - Server-rendered by default using `serverFetch<T>("endpoint")` (no `api.ts` / `hooks.ts` needed for public feeds).
  - Contact form uses `apiClient` + `schemas.ts` + `@/lib/toast`.
  - Export `generateMetadata` from `seo.ts` on every public page.

## 3. Catalog & Details (`features/products/`, `features/categories/`)
- **Scope:** Filter / Sort / Search / Pagination via URL params, Gallery, Variants, Reviews.
- **Rules:**
  - Keep all filters, sort, search, and page in URL `searchParams` so pages are shareable and SSR-ready.
  - Include every filter param in React Query `queryKey` when using client hooks.
  - Add JSON-LD (`Product` / `Offer`) in `seo.ts` on detail pages when requested.

## 4. Cart & Payments (`features/cart/`, `features/checkout/`)
- **Scope:** Add/Update/Remove, Coupons, Address, Checkout, Payment Gateway Redirect/Callback.
- **Rules:**
  - Also read [docs/agent-rules/ecommerce-features.md](ecommerce-features.md) for cart/wishlist rules.
  - Pass `useGuestToken: true` in `apiClient` **only** if the project's backend supports guest carts.
  - Handle payment gateway states explicitly: `pending` → gateway redirect → callback verification (`success` / `failed` / `cancelled`).
  - Never compute totals, discounts, or shipping on the frontend; display backend values only.

## 5. Profile (`features/profile/`, `features/orders/`)
- **Scope:** Edit Info, Avatar Upload (`FormData`), Orders/Bookings History, Addresses, Wishlist, Security/Password.
- **Rules:**
  - Guard routes in `proxy.ts` (`PROTECTED_PREFIXES`).
  - Invalidate profile/orders queries on mutations and show `@/lib/toast` feedback.

## 6. Push Notifications (`features/notifications/`)
- **Scope:** Notification Bell + Unread Count + Notification List + Web Push / FCM Permission & Service Worker.
- **Rules:**
  - Fetch list + unread count with React Query; invalidate both on mark-as-read / mark-all-read.
  - Request browser notification / FCM permission **only** from an explicit user click (never automatically on page load).
  - Register service worker cleanly in `public/` and map notification `type` + `target_id` to localized routes (`/${locale}/...`).
