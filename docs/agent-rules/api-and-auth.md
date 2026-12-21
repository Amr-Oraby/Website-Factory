# API & Authentication Rules (Read On Demand)

> **When to read:** Implementing backend API integration, React Query hooks, server data fetching, or authentication/route protection.

---

## 1. Shared API & Cookie Infrastructure

All backend communication goes directly to the CORS-enabled API configured in `NEXT_PUBLIC_API_BASE_URL` using native `fetch` and `js-cookie`:
- `lib/api/cookies.ts` — Client-side cookie helpers (`getToken`, `getUserData`, `setAuthSession`, `clearAuthSession`, `getOrCreateGuestToken`, `clearGuestToken`).
- `lib/api/envelope.ts` — Shared `ApiEnvelope<T>`, `PaginatedEnvelope<T>`, `unwrap()`, and `unwrapPaginated()` helpers.
- `lib/api/apiClient.ts` — Browser native `fetch` wrapper for Client Components and React Query hooks. Automatically attaches `Accept-Language`, `Authorization: Bearer <token>`, and `guest-token` (when guest calls `cart`), handles `FormData` and `204` empty responses, provides single-flight `refreshAccessToken()`, and clears the session + redirects on `401`.
- `lib/api/serverFetch.ts` — Server Component native `fetch` helper that reads `access_token` from `next/headers` `cookies()` and locale from `next-intl/server`.

Do **not** create Next.js `app/api/` BFF proxy routes for standard REST endpoints.

---

## 2. Feature Backend Integration Order

**CRITICAL: Verify the data first.** Before writing code for a new endpoint, check the real JSON response (`docs/api-audit/`, Postman, or ask the user). Never invent response shapes.

Follow this exact order for interactive or authenticated features:
1. **`types.ts`** — Write TypeScript interfaces from the exact backend JSON response. Type potentially missing fields as nullable (`| null`). Define mutation payload shapes.
2. **`api.ts`** — Define endpoint calls using `apiClient("endpoint", options)` with strict return types from `types.ts` (never `any`).
3. **`hooks.ts`** — Use `@tanstack/react-query` (`useQuery` for reads, `useMutation` for writes).
   - Every mutation MUST have `onSuccess` and `onError` with `@/lib/toast` (`toast.create` / `toast.delete` / `toast.success` / `toast.error`), preferring the backend `message` when available.
   - Call `queryClient.invalidateQueries` on success to refresh the UI.
4. **`components/`** — Use hooks directly inside client components and handle loading (`isLoading` / `isPending`), error, and empty states.

> **Server-Side Unauthenticated Exception:** Public server-rendered features (e.g., `home`, `categories`, `about`) fetch directly in Server Components via `serverFetch<T>("endpoint")` and skip `api.ts` / `hooks.ts`.

---

## 3. Authentication: `js-cookie` Session Flow

- **Login / Register:**
  1. Client form calls the backend login/register endpoint via `apiClient("auth/login", { method: "POST", body, skipAuthRedirect: true })`.
  2. On success, call `setAuthSession(token, safeUser)` from `@/lib/api/cookies` to store `access_token` and `user_data` cookies (this also clears any `guest_token`) and dispatch `APP_AUTH_EVENT`.
- **Single-Flight Token Refresh:**
  - Use `refreshAccessToken()` from `@/lib/api/apiClient` so concurrent callers share one in-flight refresh request and rotate cookies atomically.
  - Password change/reset endpoints often revoke older tokens — always save the newly returned token immediately.
- **Logout:**
  1. Optionally call the backend logout endpoint via `apiClient("auth/logout", { method: "POST", skipAuthRedirect: true })`.
  2. Always call `clearAuthSession()` from `@/lib/api/cookies`, dispatch `APP_AUTH_EVENT`, and clear/invalidate user queries.
- **Route protection:** Guard protected pages in `proxy.ts` (`PROTECTED_PREFIXES`) by checking `request.cookies.get("access_token")` and redirecting to `/${locale}/login` when missing or expired. Public pages must work without login.

---

## 4. Resilience, Idempotency & Security Rules

- **`Idempotency-Key: <uuid>`:** Attach on create/financial mutations that support it (contact submit, purchase requests, wallet charge/withdraw, deposits, subscriptions). **Never** attach it on price-locked or conflict-sensitive mutations (like live bids), and always set `retry: false` on mutations that must not auto-retry.
- **`403` Forbidden split:** Distinguish `profile_completed: false` (route user to complete-profile) from deactivated/banned accounts (show backend `message`). Never compare localized error text strings—check structured status codes / `data` flags.
- **`429` Rate limits:** Respect backend rate limits on login, OTP, and contact forms; display the backend message cleanly without auto-retrying.
- **CMS HTML sanitization:** Always sanitize backend HTML content (About, Terms, Privacy) on the server with `sanitize-html` before rendering via `dangerouslySetInnerHTML`.
