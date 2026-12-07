# Frontend AI Factory — Lean Software House Playbook

A fast, **low-token**, low-overhead workflow for shipping repeated client storefronts, marketplaces, and service websites with Next.js + AI.

> **Philosophy:** Build the foundation **once** in this base repo. On every client project, spend tokens only on **ground truth, feature code, and fast verification** — never on heavy daemon loops or boilerplate.

---

## 1. End-to-End Flow

```mermaid
flowchart TD
    B["BASE REPO (Built Once)\nStarter Code + docs/agent-rules/*.md + Global Skills & Hooks"] --> S1

    S1["Step 1: Feed Ground Truth (Day 0)\nFigma (<= 9 reads) -> DESIGN.md + globals.css\nPostman -> docs/api-audit/*"] --> S2

    S2["Step 2: Master Plan (1 Pass)\nBusiness Rules & Screen->API Map + Ordered Feature List\nFreeze shared layout & i18n namespaces"] --> S3

    S3["Step 3: Orchestrator + Subagents\n1 Feature = 1 Fresh Subagent\nHydrogen Medium (easy tasks & normal features)\nNeon Medium (complex / big tasks & orchestration)"] --> S4

    S4["Step 4: Fast Gate\ntypecheck + lint + build + Playwright E2E\n1 Visual Check on key screens (Desktop/Mobile x AR/EN)"] --> S5

    S5["Step 5: Merge & Push to GitHub"]
```

---

## 2. What Lives in the Base Repo (Built Once, Reused Forever)

Everything below is **already wired** in `nextjs-storefront-starter` — never rebuild it per client project:

### Code Foundation
- **Framework:** Next.js App Router (async `params`/`searchParams`, Server Components by default) + strict TypeScript.
- **Styling & Motion:** Tailwind v4 (`@theme inline`), `shadcn/ui` primitives, `framer-motion` presets (`lib/motion.ts`) with `prefers-reduced-motion`.
- **i18n & RTL:** `next-intl` for `ar` (RTL) + `en` (LTR) with **split feature namespaces** (`messages/{locale}/{feature}.json`) so parallel agents never conflict.
- **Data & Auth (Simple & Direct):** Native `fetch` via `lib/api/apiClient.ts` (client) + `lib/api/serverFetch.ts` (server) against `NEXT_PUBLIC_API_BASE_URL`, `js-cookie` session management (`lib/api/cookies.ts`), `proxy.ts` route protection, React Query, and unified toast (`lib/toast.ts`).
- **Testing & Logs:** Playwright (`390x844`, `768x1024`, `1440x900`) + `.ai/` (`progress.log`, `test-results.log`, `checkpoint.json`).
- **Quota Circuit-Breaker Hook (only hook needed):** `.agents/hooks.json` + `.agents/hooks/quota-guard.mjs` pauses cleanly on quota/rate-limit errors (`Stop`), blocks runaway calls while away (`PreInvocation`), saves an atomic `.ai/checkpoint.json`, and auto-unlocks on `/resume`, model switch, or cooldown expiry.

### Reusable `.md` Guides (Context Hygiene)
Instead of rigid scripts that break when project names or routes change, the base stores lightweight, read-on-demand `.md` guides in `docs/agent-rules/`:
- `api-and-auth.md` — Direct `apiClient`, `serverFetch`, `js-cookie` login/logout, `proxy.ts`.
- `forms-and-validation.md` — `react-hook-form`, `zod`, `FormData` uploads.
- `pages-and-filtering.md` — Server/Client split, URL search params, RTL, SEO.
- `ecommerce-features.md` — Cart, wishlist, checkout, orders (read only on e-commerce projects).
- `core-modules.md` — Lightweight reference specs for Auth, Home/Static, Catalog, Cart/Payments, Profile, Push Notifications.
- `orchestrator-workflow.md` — Copy-pasteable Orchestrator/Subagent prompts, quick review checklist, and on-demand script/hook templates.

---

## 3. The 5-Step Per-Project Playbook

### Step 1: Feed Ground Truth (Day 0 — 1 Pass)
Give the AI real data before writing a single feature:
1. **Figma MCP (≤ 9 calls max):** Extract variables/tokens + anchor screens → write `DESIGN.md` + map tokens to `app/globals.css`. **Detach Figma MCP immediately after.**
2. **Postman Audit:** Hit real staging/dev endpoints → save live `200`/`201` & `4xx` JSON shapes into `docs/api-audit/`. **Detach Postman MCP immediately after.**

### Step 2: Master Plan (1 Pass)
- Write **one** `docs/MASTER_PLAN.md` (or OpenSpec plan) starting with a short **Business Rules & Screen → API Map** section (only the glue logic not obvious from Figma or API Audit: guest vs. logged-in rules, key status transitions/payment callbacks, and ambiguous screen-to-endpoint mappings), followed by an ordered breakdown of independent features (`auth`, `home`, `catalog`, `cart`, `profile`, `notifications`).
- **Freeze shared files first:** Register all feature translation namespaces in `i18n/request.ts`, build the shared Header/Footer shell, and commit to `main` before fanning out subagents.

### Step 3: Orchestrator + Subagents + Quick Review
Skip complex external loop daemons — **subagents already give every task a 100% fresh context window**:
- **Orchestrator (`Neon Medium`):** Picks the next feature, spawns a subagent with **minimal context** (only `AGENTS.md` + 1 rule file + that feature's API audit section + `DESIGN.md`), and tracks progress in `.ai/progress.log`.
- **Subagents (`Hydrogen Medium` by default; `Neon Medium` for complex/big features):** Build 1 isolated feature folder (`features/[name]/`) + its own `messages/{ar,en}/[name].json` + its route pages.
- **Quick Review (`Hydrogen Medium`):** After each task, run a fast diff check (missing AR/EN keys, `React.FC`, hardcoded hex colors, missing `await params`, loading/error/empty states).

### Step 4: Fast Verification Gate
- **Code Gate:** `npm run typecheck`, `npm run lint`, and `npm run build` pass with 0 errors.
- **Functional Gate:** Run Playwright E2E for the feature (`npm run test:e2e`) and log results to `.ai/test-results.log`.
- **Lean Visual Check:** Capture Desktop (`1440px`) + Mobile (`390px`) in `ar` (RTL) & `en` (LTR) **only on key screens** (Home, Listing, Details, Checkout) instead of 3-iteration vision loops on every small component.

### Step 5: Merge & Push to GitHub
- Merge feature branches/worktrees into `main`, run one final `typecheck` + `lint` + `build` + Playwright smoke suite, and push to GitHub.

---

## 4. Token-Saving Model Routing (2-Model Rule)

We use **only 2 models** — `Hydrogen Medium` and `Neon Medium` (**no Pro tier**):

| Task | Model | Why |
| :--- | :--- | :--- |
| Easy tasks & normal features: translation JSONs (`ar`/`en`), TypeScript types from `docs/api-audit/`, static pages (About/Terms/Privacy), standard CRUD/UI features, forms, hooks, Playwright E2E, quick per-task diff reviews | **Hydrogen Medium** | Default workhorse — handles ~75–80% of daily delivery at lowest credit cost |
| Complex or big tasks: Day-0 Figma → `DESIGN.md`, Postman audit docs, Master Plan (with Business Rules & Screen→API Map), Orchestrator, complex auth/checkout/payment flows, hard-to-reproduce bugs | **Neon Medium** | High reasoning for architecture, cross-file coordination, and tricky logic without Pro credit burn |

### 5 Golden Rules to Cut Token Waste
1. **Never dump all docs into a prompt** — pass only the 2–3 exact files the subagent needs.
2. **Detach Figma MCP after Day 0** — coding agents should read `DESIGN.md`, never Figma.
3. **1 feature = 1 fresh subagent** — prevents long-chat context bloat (200-turn chats burn 5x tokens).
4. **Split i18n JSONs by feature** — subagents only read/write a 30-line JSON file instead of a 2,000-line monolith.
5. **Direct `js-cookie` + native `fetch`** — eliminates BFF route handler boilerplate on every endpoint.
