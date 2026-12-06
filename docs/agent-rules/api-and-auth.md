# API & Authentication Rules (Read On Demand)

> **When to read:** Implementing backend API integration, React Query hooks, server data fetching, or authentication/route protection.

---

## 1. Shared API & Cookie Infrastructure

All backend communication goes directly to the CORS-enabled API configured in `NEXT_PUBLIC_API_BASE_URL` using native `fetch` and `js-cookie`:
- `lib/api/cookies.ts` — Client-side cookie helpers (`getToken`, `getUserData`, `setAuthSession`, `clearAuthSession`, `getOrCreateGuestToken`, `clearGuestToken`).
- `lib/api/apiClient.ts` — Browser native `fetch` wrapper for Client Components and React Query hooks. Automatically attaches `Accept-Language`, `Authorization: Bearer <token>`, and `guest-token` (when guest calls `cart`), handles `FormData` and `204` empty responses, and clears the session + redirects on `401`.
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
  2. On success, call `setAuthSession(token, safeUser)` from `@/lib/api/cookies` to store `access_token` and `user_data` cookies (this also clears any `guest_token`).
- **Logout:**
  1. Optionally call the backend logout endpoint via `apiClient("auth/logout", { method: "POST", skipAuthRedirect: true })`.
  2. Always call `clearAuthSession()` from `@/lib/api/cookies` and clear/invalidate user queries.
- **Route protection:** Guard protected pages in `proxy.ts` (`PROTECTED_PREFIXES`) by checking `request.cookies.get("access_token")` and redirecting to `/${locale}/login` when missing or expired. Public pages must work without login.
