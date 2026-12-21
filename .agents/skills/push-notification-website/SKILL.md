---
name: push-notification-website
description: End-to-end Firebase Cloud Messaging (FCM) Web Push Notifications integration guide for Next.js App Router websites (direct REST API or BFF), including post-login permission prompt UI, foreground + background OS banners, deep-linking, auth token sync, and battle-tested debugging checklists for every common browser/SW/OS pitfall.
---

# Push Notifications for Websites (`push-notification-website`)

Use this skill whenever integrating **Firebase Cloud Messaging (FCM) Web Push Notifications** into a Next.js App Router website (either direct client-to-backend REST API or Next.js BFF).

---

## 1. Required Inputs (Verify Before Writing Code)

Never guess credentials or backend contracts. Check the codebase/docs first, then ask the user ONLY for what is missing:

1. **Firebase Web App Config** (from Firebase Console -> Project Settings -> Web App):
   - `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`, optional `databaseURL`.
   - **Sanitize pasted snippets:** strip curly quotes and markdown link wrappers into plain strings.
2. **Firebase Web Push VAPID Key** (`NEXT_PUBLIC_FIREBASE_VAPID_KEY`, from Cloud Messaging -> Web Push certificates).
3. **Branding & Icon**:
   - Fallback notification title (app name, localized in AR/EN).
   - Notification icon & badge path — **always prefer PNG** (e.g., `/images/logo-icon.png`) over SVG for full cross-browser/OS compatibility.
4. **Backend API Contract** (check `docs/api-audit/` first):
   - Architecture: **direct client API** (`apiClient`) vs **BFF route handlers**.
   - Auth endpoints accepting push tokens (`login`, `verify`, `complete-profile`, `token/refresh`, `logout`), exact field names (e.g., `device_token` + `type: "web"`), and whether `device_token` is optional.
   - Dedicated FCM registration endpoint if available (e.g., `POST /api/v1/general/auth/fcm-token` with `user-type: client` header and `{ new_device_token, new_device_type: "web", old_device_token?, old_device_type? }`).
   - FCM `data` payload keys for deep-linking (`url`, `click_action`, `notify_type`/`type`, `notify_id`, etc.).
5. **UX Preference**:
   - Post-login/register permission prompt style: non-blocking floating corner card (recommended) vs centered modal.

---

## 2. Implementation Architecture

### Step 1: Dependency & Environment Variables
1. Install `firebase` (`npm install firebase` / `npm.cmd install firebase` on Windows PowerShell).
2. Add placeholders to `.env.example` and real values to `.env` / `.env.local` (never commit `.env`):
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_DATABASE_URL=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   NEXT_PUBLIC_FIREBASE_VAPID_KEY=
   ```
3. **Important:** Restart `next dev` after adding `NEXT_PUBLIC_*` variables so Turbopack/Webpack bundles them into client chunks.

### Step 2: Service Worker (`public/firebase-messaging-sw.js`)
- Static files in `public/` cannot read `process.env`, so place the public Firebase Web App config directly in `public/firebase-messaging-sw.js` (public identifiers, not secrets) — **and document in `docs/guides/` that switching Firebase projects requires updating this file too**.
- Verify Next.js `proxy.ts` / middleware matcher excludes `.js` files so `/firebase-messaging-sw.js` returns `200 application/javascript`.
- **Mandatory SW lifecycle hooks:**
  ```js
  self.addEventListener("install", () => {
    self.skipWaiting();
  });
  self.addEventListener("activate", (event) => {
    event.waitUntil(self.clients.claim());
  });
  ```
- Load Firebase compat scripts from gstatic (`12.0.0` verified):
  ```js
  importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-app-compat.js");
  importScripts("https://www.gstatic.com/firebasejs/12.0.0/firebase-messaging-compat.js");
  ```
- In `messaging.onBackgroundMessage`:
  - Resolve title/body from `payload.notification` falling back to `payload.data`.
  - Resolve target URL via a shared mapping (`url` -> `click_action` -> `notify_type` + `notify_id` -> `/notifications`).
  - Call `self.registration.showNotification(title, { body, icon: "/images/logo-icon.png", badge: "/images/logo-icon.png", tag: \`app-bg-${Date.now()}\`, renotify: true, data: { ...payload.data, url: targetUrl } })`.
  - Broadcast `{ type: "FCM_PUSH", payload }` via `postMessage` to all open window clients so in-app queries invalidate.
- In `notificationclick`:
  - `event.notification.close()`.
  - Focus an existing same-origin tab (calling `client.navigate(targetHref)` if on a different path) or call `self.clients.openWindow(targetHref)`.

### Step 3: SSR-Safe FCM Helper (`features/notifications/fcm.ts`)
- Guard all browser APIs with `typeof window !== "undefined"` and Firebase's `await isSupported()`.
- Lazy singleton for `getMessaging(app)` (reuse `getApps()[0]` if already initialized).
- Store `device_token` and `appId` in cookies (`app_fcm_token`, `app_fcm_app_id`, `sameSite: "lax"`, `secure` on HTTPS); auto-clear if `appId` changes.
- `getDeviceTokenForAuth()` — **synchronous, non-blocking** cookie reader for auth payloads (never prompt or await SW during login).
- `requestFcmToken({ askPermission })`:
  1. Request `Notification.requestPermission()` only when `permission === "default"` and `askPermission !== false`.
  2. Register `/firebase-messaging-sw.js` with `{ scope: "/" }`.
  3. **Wait for active worker:** `const activeReg = registered.active ? registered : await navigator.serviceWorker.ready;`.
  4. Call `getToken(messaging, { vapidKey, serviceWorkerRegistration: activeReg })`.
  5. Log failures with `console.warn("[FCM] ...")` — never swallow silently.
- `showBrowserNotification({ title, body, url })` (for **foreground** messages!):
  1. Check `Notification.permission === "granted"`.
  2. Prefer `activeReg.showNotification(title, { body, icon, badge, tag: \`app-fg-${Date.now()}\`, silent: false, data: { url } })`.
  3. Fall back to `new Notification(title, opts)` with `notification.onclick` navigating to `url`.
- Optional subtle Web Audio API chime (`playNotificationChime()`), wrapped in `try/catch`.

### Step 4: Hook, Toast Action & Global Listener
- **Hook (`usePushNotifications` in `features/notifications/hooks.ts`):**
  - Depend on **`user?.id`** (primitive), **NEVER on the `user` object reference**.
  - Track `supported`, `permission`, `dismissed` (`localStorage`), `requesting`, and `syncedTokenRef`.
  - Also provide a settings toggle in Profile/Notifications so users who clicked "Later" can re-enable push later.
  - When signed in and `permission === "granted"`, silently fetch token and sync once per session via the backend FCM endpoint (sending `old_device_token` when rotated).
  - Subscribe to foreground `onMessage` AND `navigator.serviceWorker` `"message"` (`event.data?.type === "FCM_PUSH"`):
    - Invalidate `["notifications"]` React Query cache.
    - On foreground `onMessage`: play chime, call `showBrowserNotification(...)` for the **real OS banner**, and show an in-app toast with a clickable **View** action button (avoid duplicating toasts if Socket.IO also emits `notification.created`).
- **Global Component (`PushNotificationListener.tsx`):**
  - Mount once inside `AppProviders.tsx` (alongside `<Toaster />`).
  - Render a dismissible, RTL/LTR-aware floating card (`fixed end-4 bottom-4 z-50`) when `user && supported && permission === "default" && !dismissed`.
- **Translations:** Add `push.*` keys to **both** `messages/ar/notifications.json` and `messages/en/notifications.json`.

### Step 5: Auth Integration
- Attach `device_token` from `getDeviceTokenForAuth()` + `type: "web"` to `login`, `verify`, `complete-profile`, `token/refresh`, and `logout`.
- When `device_token` is `undefined`, **omit it** (when backend marks it optional) so login/logout never blocks.

---

## 3. Common Pitfalls & Fixes

| # | Symptom | Root Cause | Fix |
|---|---|---|---|
| 1 | Only in-app toast shows; no OS banner while tab is open | Firebase skips SW `onBackgroundMessage` in foreground and only invokes `onMessage`. | Call `showBrowserNotification()` inside `onMessage` using `activeReg.showNotification()`. |
| 2 | `POST /fcm-token` never fires right after login | `useEffect` depended on `user` object reference instead of `user?.id`. | Extract `const userId = user?.id ?? null;` and depend on `userId`. |
| 3 | SW stuck in `installing`/`waiting` or `No active Service Worker` | Missing `skipWaiting()` / `clients.claim()` in SW. | Add `install`/`activate` hooks and wait for `reg.active ? reg : await navigator.serviceWorker.ready`. |
| 4 | OS banner never appears on Windows Chrome/Edge | Windows OS had Chrome notifications turned OFF or Focus Assist ON. | Check Windows Settings -> System -> Notifications and test `new Notification("Test")` in DevTools. |
| 5 | Playwright tests fail with permission denied | Standard `browser.newContext()` runs incognito (blocks Push API). | Use `chromium.launchPersistentContext(tempDir, { headless: false, channel: "chrome" })` + `grantPermissions(["notifications"])`. |
| 6 | Repeat notifications silently coalesced | Missing unique `tag` / `renotify`. | Pass unique `tag` (`app-fg-${Date.now()}`) and `renotify: true` (in SW) + `silent: false`. |
| 7 | `NEXT_PUBLIC_FIREBASE_*` empty at runtime | `.env` edited while `next dev` was already running. | Restart the dev server after updating `.env`. |
