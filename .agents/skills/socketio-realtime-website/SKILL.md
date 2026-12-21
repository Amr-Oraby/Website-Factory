---
name: socketio-realtime-website
description: End-to-end Socket.IO v4 real-time integration pattern for Next.js App Router websites: REST bootstrap, singleton socket manager with reference-counted channels, subscribe-ack-then-REST-reload ordering, JWT auth error recovery, account-switch reconnect, and automatic REST polling fallback.
---

# Socket.IO v4 Real-Time Integration (`socketio-realtime-website`)

Use this skill whenever adding **Socket.IO v4 real-time updates** (live auctions, chat, order tracking, live notifications) to a Next.js App Router storefront.

> **Golden Rule:** **REST is always the source of truth; Socket.IO is the live accelerator.** Mutations (bidding, sending, closing) stay REST calls. If the socket drops, the screen stays usable via REST polling fallback.

---

## 1. Architecture Blueprint

1. **Bootstrap via REST** (`GET /api/v1/general/realtime/connection` or project equivalent):
   - Never hardcode WebSocket URLs in client code.
   - If the backend returns `{ enabled: false }`, keep the app cleanly on REST without errors.
2. **Single Shared Connection (`lib/realtime/socketManager.ts`):**
   - One `Socket` instance per browser tab (`transports: ["websocket"]`, `auth: token ? { token } : {}`).
   - **Reference-counted channels (`refCount`):** Multiple components subscribing to the same room only emit `"subscribe"` once, and only emit `"unsubscribe"` when the last consumer unmounts.
   - **Auto-resubscribe on reconnect:** Re-emit `"subscribe"` for all active channels inside `socket.on("connect", ...)`.
3. **Ordering Guarantee (`subscribe` ack -> REST reload):**
   - Emit `"subscribe"` with an acknowledgement callback.
   - Inside `onSubscribed()`, reload the REST snapshot **after** receiving `{ ok: true }` so no event is lost in the window between initial SSR/REST fetch and joining the room.
4. **Auth & Identity Lifecycle:**
   - Socket.IO validates `auth.token` only on connect.
   - Listen for the app's auth change event (`APP_AUTH_EVENT` / `window` event) — disconnect and reconnect immediately on login, logout, or account switch.
   - Handle `connect_error` codes explicitly:
     - `AUTH_EXPIRED` -> call single-flight `refreshAccessToken()`, update `socket.auth`, and reconnect.
     - `AUTH_REVOKED` -> verify via the REST bootstrap endpoint first (`200` = transient server hiccup -> exponential backoff retry `1s -> 30s`; `401`/`403` = clear auth session).
     - `AUTH_INVALID` / `AUTH_FAILED` -> clear auth session and mark `offline`.
5. **Event Deduplication & Ordering:**
   - Guard against stale/out-of-order events using monotonic counters or timestamps (e.g., `data.version <= current.version` or `data.bids_count <= current.bidsCount`).
   - Ignore live update events after a terminal close event.
6. **Socket-Down REST Fallback:**
   - Expose `{ status, isConnected, isDisconnected, isDisabled }` from `useRealtimeChannel`.
   - When `isDisconnected || isDisabled` on an active live screen, start a clean REST polling interval (e.g., every 4–5s) and stop it automatically once `isConnected` returns.

---

## 2. Starter Templates

Copy and adapt the ready-made starter files from `docs/templates/realtime/`:
- `docs/templates/realtime/socketManager.ts` -> `lib/realtime/socketManager.ts`
- `docs/templates/realtime/useRealtimeChannel.ts` -> `lib/realtime/useRealtimeChannel.ts`

Install `socket.io-client` (`npm install socket.io-client`) only when the project actually uses real-time features.

---

## 3. Pitfalls to Avoid

1. **Global notifications on non-live pages:** If `notification.created` is delivered over Socket.IO on an auto-joined user channel, ensure signed-in users trigger `ensureConnected()` globally (e.g., in `Navbar` or `AppProviders`) — not only when visiting a live room.
2. **Duplicate toasts with FCM Push:** If both Socket.IO (`notification.created`) and FCM foreground `onMessage` can fire for the same notification, deduplicate by notification `id` or let only one channel display the in-app toast.
3. **Silent `subscribe` ack failures:** Handle `{ ok: false, code }` in the `subscribe` ack (log warning / trigger fallback polling).
4. **Never put `events` object directly in `useEffect` deps:** Store `events` and `onSubscribed` in `useRef` inside `useRealtimeChannel` so inline callbacks don't cause unsubscribe/resubscribe thrashing on every render.
