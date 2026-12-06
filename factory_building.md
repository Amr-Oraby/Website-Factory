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
- [x] **MCPs Already Connected:** `github`, `postman-mcp-server`, `context7`.

---

## 2. Not Done Yet — Automation Layer

### A. MCP Connections
- [ ] **Figma MCP:** Install and connect the Figma plugin (`antigravity-plugins-partners/plugin/figma`) for Day 0 design extraction (`≤ 8` reads → `DESIGN.md` + `app/globals.css`).

### B. Exact Output Templates / Shapes (`docs/templates/`)
- [ ] **`DESIGN.md` template:** Standard sections for color tokens, typography scale, spacing/radii, shadows, component geometry, and RTL rules.
- [ ] **`docs/api-audit/` templates:** Exact required shapes for the audit docs (`01-summary.md`, `02-endpoints.md`, `03-response-schemas.md`, `04-errors.md`, `05-auth-flows.md`).
- [ ] **`docs/BRD-ai.md` template:** Business rules, status transitions, guest vs. logged-in permission matrix, and API-to-screen map.
- [ ] **Master Plan / Task List template:** Standard fields per feature task (`feature`, `model_tier`, `files_to_read`, `files_to_edit`, `verification_steps`, `status`).

### C. Reusable Lean Skills (Global or `.agents/skills/`)
- [ ] `figma-to-design-md` — Enforces ≤ 8 Figma reads, generates `DESIGN.md` + `app/globals.css`, reminds to detach Figma MCP.
- [ ] `postman-api-audit` — Runs Postman endpoints against staging/dev and fills `docs/api-audit/*`.
- [ ] `brd-and-master-plan` — Turns client brief + `DESIGN.md` + `docs/api-audit/` into `docs/BRD-ai.md` + ordered feature plan + freezes shared namespaces.
- [ ] `feature-builder` — Scaffolds `features/[name]/` (`types.ts`, `api.ts`, `hooks.ts`, `schemas.ts`, `components/`), adds AR + EN keys, wires `@/lib/toast`.
- [ ] `visual-qa-check` — Captures Desktop (`1440px`) + Mobile (`390px`) in AR & EN for the 4–5 key screens and checks against `DESIGN.md`.

### D. Lightweight Scripts & Hooks
- [ ] **`scripts/check-i18n.mjs`:** Fast Node script verifying every key in `messages/ar/*.json` matches `messages/en/*.json` (and wire `npm run check:i18n`).
- [ ] **Post-edit quality/i18n hook:** Runs `check-i18n.mjs` and flags forbidden patterns (`React.FC`, missing `await params`).
- [ ] **Pre-push / Stop gate hook:** Blocks declaring a task done unless `typecheck`, `lint`, and `build` pass with 0 errors.
- [ ] **Figma call-budget guard hook:** Tracks Figma MCP calls and warns/stops before exceeding the free-tier budget.

### E. Model Routing Names & Final Packaging
- [ ] **Map concrete model names in `factory_plan.md`:** Replace generic `Low` / `Medium` / `High` labels with your actual Antigravity tiers (`flash_lite`/`flash`, standard balanced `inherit`, `pro`).
- [ ] **Publish Template Repo:** Commit and push this base repo to your private `nextjs-storefront-starter` GitHub template repository.
- [ ] **Package as Antigravity Plugin (optional final step):** Bundle the 5 lean skills + hooks + rule templates into `frontend-factory-plugin`.
