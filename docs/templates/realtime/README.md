# Real-Time (Socket.IO v4) Starter Template

Copy these files into `lib/realtime/` when your project uses Socket.IO v4:

1. Install dependency: `npm install socket.io-client`
2. Copy `socketManager.ts` and `useRealtimeChannel.ts` into `lib/realtime/`.
3. Update `BOOTSTRAP_ENDPOINT` and `KNOWN_EVENTS` in `socketManager.ts` to match your backend contract (`docs/api-audit/`).
4. See `docs/agent-rules/realtime-and-push.md` and `.agents/skills/socketio-realtime-website/SKILL.md` for full rules.
