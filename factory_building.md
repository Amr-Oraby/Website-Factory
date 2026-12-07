# Frontend Factory — Build Progress Checklist

Tracks what is **already built** in this base repo (`nextjs-storefront-starter`) and what is **still pending** to make client project creation fully automated (per [factory_plan.md](factory_plan.md)).

---

## 1. Done — Base Starter & Rules

- [x] **Framework & Tooling:** Next.js 16 App Router (async `params`/`searchParams`, Server Components by default), TypeScript `strict: true`, ESLint flat config (`eslint.config.mjs`), `next.config.ts`, `.env.example`, `.gitignore`.
- [x] **Styling & Motion:** Tailwind v4 (`@theme inline` in `app/globals.css`), `shadcn/ui` primitives + `components.json` (`rtl: true`), `framer-motion` presets (`lib/motion.ts`) + `prefers-reduced-motion` support (`MotionConfig` + CSS).
- [x] **i18n & RTL:** `next-intl` configured for `ar` (`rtl`) and `en` (`ltr`) with **split feature namespaces** (`messages/{locale}/{feature}.json`) in `i18n/request.ts`, `i18n/routing.ts`, `i18n/navigation.ts`.
- [x] **Data & Auth (Simple & Direct):** Native `fetch` (`lib/api/apiClient.ts` + `lib/api/serverFetch.ts`) against `NEXT_PUBLIC_API_BASE_URL`, `js-cookie` session helpers (`lib/api/cookies.ts` with opt-in `useGuestToken`), `proxy.ts` route protection, React Query (`AppProviders.tsx`), and unified toast (`lib/toast.ts` + `Toaster`).
- [x] **Testing & Logs:** Playwright (`playwright.config.ts`) with Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`) viewports, verified smoke test (`e2e/tests/smoke.spec.ts` — 3/3 passed), and `.ai/` folder (`progress.log`, `test-results.log`, `checkpoint.json`).
- [x] **OpenSpec & Agent Rules:** OpenSpec initialized (`openspec/config.yaml`, `openspec/specs/`, 6 OpenSpec skills in `.agents/skills/`), concise `AGENTS.md` (91 lines), and 6 read-on-demand guides in `docs/agent-rules/` (`api-and-auth.md`, `forms-and-validation.md`, `pages-and-filtering.md`, `ecommerce-features.md`, `core-modules.md`, `orchestrator-workflow.md`).
- [x] **Lean Factory Plan:** Consolidated into [factory_plan.md](factory_plan.md).
- [x] **MCPs Already Connected:** `github`, `postman-mcp-server`, `context7`, `figma_figma` (Starter plan, verified via `whoami`).

---

## 2. Not Done Yet — Automation Layer

### A. MCP Connections
- [x] **Figma MCP:** Installed and connected (`antigravity-plugins-partners/plugin/figma` → `figma_figma`) for Day 0 design extraction (`≤ 8` reads → `DESIGN.md` + `app/globals.css`).

### B. Exact Output Templates / Shapes (`docs/templates/`)
- [x] **`DESIGN.md` template:** Created at `docs/templates/DESIGN.md` (Light-mode color tokens HEX+HSL, EN+AR typography scale, layout grid, radii/shadows, component geometry, RTL rules, iconography, screen-by-screen blueprints).
- [x] **`docs/api-audit/` template:** Created at `docs/templates/API_AUDIT.md` (14 sections: overview, auth flow, global conventions, error catalog, localization, numerals/formats, enums, rate limits, file uploads, endpoint index, issues, blocked/gaps, danger zone, stack-generic frontend notes; feeds `docs/api-audit/README.md` + per-domain `endpoints/<folder>.md`).

### C. Reusable Lean Skills (Global or `.agents/skills/`)
- [x] `figma-to-design-md` — Created at `.agents/skills/figma-to-design-md/SKILL.md` (enforces 6–10 Figma reads max, generates `DESIGN.md` + wires Light-mode `app/globals.css` & fonts + guides pixel-perfect UI building & Figma MCP detach).
- [x] `postman-api-audit` — Created at `.agents/skills/postman-api-audit/SKILL.md` + zero-dep `scripts/audit-runner.mjs` + `scripts/selftest.mjs` (verified 14/14 passing). MCP-first (`≤ 6` calls, `check-collection`, optional `fetch-collection`), two-layer Danger Zone guard, fixed staging OTP, resumable state, OpenAPI 3.1 + TS types + compact digests + `verify-docs`.

### D. Lightweight Scripts & Hooks
- [x] **Quota / Rate-Limit Circuit-Breaker Hook (only hook needed):** Created `.agents/hooks.json` + `.agents/hooks/quota-guard.mjs` + `.agents/quota-guard.config.example.json` + `.agents/hooks/quota-guard.test.mjs` (12/12 passing). Classifies `hard_quota` / `rate_limit` / `overloaded`, escalates transient errors (3 in 120s), pauses with `Retry-After` / cooldown + atomic locked `.ai/checkpoint.json` + log rotation, blocks runaway calls while away, and auto-unlocks on `/resume`, model switch, or cooldown expiry. *(Extra post-edit, pre-push, and Figma budget hooks dropped to stay lean.)*

### E. Model Routing Names & Final Packaging
- [x] **Map concrete model names in `factory_plan.md`:** Updated to the 2-model rule (`Hydrogen Medium` for easy tasks & normal features, `Neon Medium` for complex/big tasks & orchestration — no Pro tier) across `factory_plan.md` and `docs/agent-rules/orchestrator-workflow.md`.
- [ ] **Publish Template Repo:** Commit and push this base repo to your private `nextjs-storefront-starter` GitHub template repository.
