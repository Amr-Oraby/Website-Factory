# Real-Time (Socket.IO) & Web Push (FCM) Rules (Read On Demand)

> **When to read:** Implementing Socket.IO real-time rooms, live updates, or Firebase Cloud Messaging (FCM) Web Push notifications.
> For full step-by-step runbooks, also read `.agents/skills/socketio-realtime-website/SKILL.md` and `.agents/skills/push-notification-website/SKILL.md`.

---

## 1. Socket.IO Real-Time Rules

- **REST is always the source of truth:** Never make Socket.IO the only path for data or mutations. Actions (bidding, checkout, status changes) stay REST calls; sockets push live updates.
- **Bootstrap via REST:** Fetch `{ enabled, url, path }` from the backend bootstrap endpoint. If `enabled: false`, stay cleanly on REST with zero errors.
- **Single shared connection:** Use one singleton manager per tab (`lib/realtime/socketManager.ts`) with reference-counted channels (`refCount`) so multiple components share one subscription.
- **Ordering (`subscribe` ack -> REST reload):** Subscribe inside `socket.on("connect", ...)` and reload the REST snapshot **after** receiving the `subscribe` ack `{ ok: true }` so no event is missed between SSR/REST and room join.
- **Auth lifecycle:** Listen to `APP_AUTH_EVENT` to disconnect & reconnect on sign-in, sign-out, or account switch. On `AUTH_EXPIRED`, call single-flight `refreshAccessToken()` and reconnect. On `AUTH_REVOKED`, verify via the REST bootstrap endpoint before clearing the session.
- **Event deduplication:** Ignore out-of-order/stale events using monotonic counters (`bids_count`, `version`, or `updated_at`) and ignore updates after terminal close events.
- **Socket-down fallback:** When `status` is `reconnecting`, `offline`, or `disabled`, fall back to periodic REST polling (e.g., 4–5s on live screens) until reconnected.

---

## 2. Web Push (FCM) Rules

- **Explicit user gesture only:** Never call `Notification.requestPermission()` automatically on page load. Show a polite post-login prompt card (and provide a settings toggle so users who dismissed it can re-enable later).
- **Primitive `useEffect` deps:** Depend on `user?.id` (primitive), never on the `user` object reference, or in-flight `requestFcmToken()` calls will cancel during auth transitions.
- **Foreground + Background banners:** Firebase skips SW `onBackgroundMessage` when a tab is active. Inside `onMessage`, show a real OS banner via `activeReg.showNotification(...)` (fallback `new Notification(...)`) in addition to refreshing React Query caches.
- **Avoid duplicate toasts:** If both Socket.IO (`notification.created`) and FCM foreground `onMessage` can deliver the same notification, deduplicate by notification ID or show the in-app toast from only one channel.
- **Service Worker lifecycle:** Include `self.skipWaiting()` in `install` and `self.clients.claim()` in `activate`. Wait for `registered.active ? registered : await navigator.serviceWorker.ready` before calling `getToken` or `showNotification`.
- **Use PNG icons:** Always use `.png` (not `.svg`) for notification `icon` and `badge`.
- **Keep SW config in sync:** `public/firebase-messaging-sw.js` cannot read `process.env` — document clearly whenever Firebase config changes so both `.env` and the SW are updated together.
