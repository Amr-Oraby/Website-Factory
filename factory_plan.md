# Frontend AI Factory — UI-First → Staged-Backend Playbook

A fast, **low-token**, low-overhead workflow for shipping repeated client storefronts, marketplaces, and service websites with Next.js + AI when **Figma designs arrive first and backend APIs arrive later**.

> **Philosophy:** Build the foundation **once** in `Website-Factory`. On every client project, ship a **pixel-perfect, 3-tier responsive UI with typed `mock.ts` data first**, freeze a clean UI milestone, and then connect real backend APIs in **difficulty-ordered stages**.

---

## 1. End-to-End Flow (6 Phases)

```mermaid
flowchart TD
    B["BASE REPO (Website-Factory)\\nStarter Code + docs/agent-rules/*.md + Skills & Hooks"] --> P0

    P0["Phase 0: Design Foundation + Core Pages\\nFigma (<= 9-11 reads) -> DESIGN.md + globals.css + assets\\nBuild Shared Shell (Header/Footer/UI) + Core Pages (mock.ts)\\nDetach Figma MCP immediately after"] --> P1

    P1["Phase 1: Remaining Pages (0 Figma Reads)\\nUser drops screenshots -> build all remaining pages 1-by-1\\nUsing DESIGN.md + per-feature mock.ts + 3-tier responsive + shadcn Carousel"] --> P2

    P2["Phase 2: Pixel-Perfect Polish, 3-Tier Responsive QA & UI Freeze\\nVerify Big / Medium / Small (down to 340px) x AR/EN\\nCommit clean ui-complete milestone"] --> P3

    P3["Phase 3: Backend API Audit (When Backend Is Ready)\\nPostman / Swagger / Backend .md -> docs/api-audit/*\\nGenerate docs/BACKEND_INTEGRATION_ROADMAP.md"] --> P4

    P4["Phase 4: Difficulty-Ordered Backend Integration\\n1. Public / Fixed-Data Pages -> 2. Full Auth\\n3. Profile & Settings -> 4. Core Business Flows\\nSwap mock.ts -> api.ts / hooks.ts / serverFetch"] --> P5

    P5["Phase 5: Final Gate & Push to GitHub\\ntypecheck + lint + build + Playwright E2E"]
```

---

## 2. What Lives in the Base Repo (Built Once, Reused Forever)

Everything below is **already wired** in `Website-Factory` (`nextjs-storefront-starter`) — never rebuild it per client project:

### Code Foundation
- **Framework:** Next.js App Router (async `params`/`searchParams`, Server Components by default) + strict TypeScript.
- **Styling & Motion:** Tailwind v4 (`@theme inline`, Light-mode `oklch`), `shadcn/ui` primitives (including `shadcn/ui` Carousel for horizontal card rows), `framer-motion` presets (`lib/motion.ts`) with `prefers-reduced-motion`.
- **i18n & RTL:** `next-intl` for `ar` (RTL) + `en` (LTR) with **split feature namespaces** (`messages/{locale}/{feature}.json`) so parallel agents never conflict.
- **Data & Auth (Simple & Direct):** Native `fetch` via `lib/api/apiClient.ts` (client) + `lib/api/serverFetch.ts` (server) against `NEXT_PUBLIC_API_BASE_URL`, `js-cookie` session management (`lib/api/cookies.ts`), `proxy.ts` route protection, React Query, and unified toast (`lib/toast.ts`).
- **Testing & Logs:** Playwright (`340px`/`390px`, `768px`, `1440px`) + `.ai/` (`progress.log`, `test-results.log`, `checkpoint.json`).
- **Quota Circuit-Breaker Hook:** `.agents/hooks.json` + `.agents/hooks/quota-guard.mjs` pauses cleanly on quota/rate-limit errors (`Stop`), blocks runaway calls (`PreInvocation`), saves `.ai/checkpoint.json`, and auto-unlocks on `/resume`, model switch, or cooldown expiry.

### Reusable `.md` Guides (Context Hygiene)
Lightweight, read-on-demand `.md` guides in `docs/agent-rules/`:
- `api-and-auth.md` — Direct `apiClient`, `serverFetch`, `js-cookie` login/logout, `proxy.ts`.
- `forms-and-validation.md` — `react-hook-form`, `zod`, `FormData` uploads.
- `pages-and-filtering.md` — Server/Client split, 3-tier responsive grids, `shadcn/ui` Carousel rule, URL params, RTL, SEO.
- `ecommerce-features.md` — Cart, wishlist, checkout, orders (read only on e-commerce projects).
- `payments-and-wallet.md` — Hosted payment gateways, verification loops, wallets.
- `realtime-and-push.md` — Socket.IO real-time rooms & FCM Web Push notifications.
- `core-modules.md` — Lightweight reference specs for Auth, Home/Static, Catalog, Cart/Payments, Profile, Notifications.
- `orchestrator-workflow.md` — Orchestrator/Subagent prompts and quick review checklist.

---

## 3. Core UI Engineering Standards (Enforced From Phase 0)

### A. Per-Feature `mock.ts` Rule (Zero UI Rewrites in Phase 4)
- During Phases 0–2, **never hardcode arrays or strings directly inside page/card JSX**.
- Put all mock data in **`features/[name]/mock.ts`** typed against `features/[name]/types.ts`, and pass data into UI components via clean props.
- In Phase 4, connecting the backend only swaps `mock.ts` → `api.ts` / `hooks.ts` / `serverFetch` while keeping the pixel-perfect UI untouched.

### B. 3-Tier Responsive System (Built While Coding — Down to `340px`)
Every page, section, and card defines explicit **font sizes, paddings, gaps, and spacing** across 3 screen tiers:

| Tier | Viewport Range | Card Grid Columns (Products / Courses / Listings) | Spacing & Typography |
| :--- | :--- | :--- | :--- |
| **Small (Mobile)** | **`340px` – `767px`** | **2 columns** (`grid-cols-2`) | Dedicated small font sizes, compact padding (`px-3`/`px-4`), tighter gaps (`gap-3`), zero horizontal overflow at `340px`, touch targets `≥ 44px` |
| **Medium (Tablet)** | **`768px` – `1023px`** | **3 columns** (`md:grid-cols-3`) | Dedicated medium font sizes, tablet padding (`md:px-6`), balanced gaps (`md:gap-4`) |
| **Big (Desktop)** | **`≥ 1024px` (`lg` / `xl`)** | **Max per design (`3`, `4`, or `5` cols)** (`lg:grid-cols-4` or `xl:grid-cols-5`) | Exact Figma desktop font sizes, container width, gutters, and gaps |

### C. Horizontal Card Rows = `shadcn/ui` Carousel
- Whenever cards appear side-by-side in a horizontal showcase/slider row (Featured Products/Courses, Categories, Consultants, Testimonials, Related Items), **always use the `shadcn/ui` Carousel** (`components/ui/carousel.tsx` via `embla-carousel-react` with `opts={{ direction: isRtl ? "rtl" : "ltr", align: "start" }}`), sized cleanly for Small (`2` visible / `basis-1/2`), Medium (`3` visible / `md:basis-1/3`), and Big (`3–5` visible / `lg:basis-1/4` or `xl:basis-1/5`).

### D. Strict Bilingual RTL/LTR Parity (`ar` + `en`) at Every Step
- Every project supports **Arabic (`ar`, `dir="rtl"`)** and **English (`en`, `dir="ltr"`)** as first-class citizens — never bolt RTL on at the end.
- **Logical CSS only:** Always use `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`/`border-e`, and logical corners (`rounded-ss-`, `rounded-se-`, `rounded-es-`, `rounded-ee-`).
- **Direction-aware primitives:** Wrap `AppProviders` in Radix `DirectionProvider` (`dir={dir}`) so every `Sheet`, `Dialog`, `Select`, `DropdownMenu`, `Tabs`, and `Carousel` flips automatically.
- **Mirror directional icons AND big hero/banner images on locale switch:** Flip arrows/chevrons (`rtl:rotate-180`) AND directional hero/CTA/editorial person & illustration images (`rtl:-scale-x-100` or `ltr:-scale-x-100`) so subjects always face the headline/copy in both locales. Never flip logos, text-bearing images, currency icons, checkmarks, stars, or search icons.
- **Verify both locales on every step:** Inspect `/ar` (RTL) and `/en` (LTR) across Small (`340px`), Medium (`768px`), and Big (`1440px`) before marking any page done.

---

## 4. The 6-Phase Per-Project Playbook

### Phase 0: Design Foundation + Core Pages (Figma MCP — Least Reads Possible)
1. Run `figma-to-design-md` (`≤ 9` reads standard; `≤ 11` max for large apps with user approval):
   - Extract tokens, 3-tier typography/spacing specs, and anchor layouts → write `DESIGN.md` + wire Light-mode `oklch` tokens & fonts into `app/globals.css` and `app/[locale]/layout.tsx` + download brand assets locally.
2. **Build Core UI Immediately:**
   - Align shared `components/ui/` primitives (`Button`, `Input`, `Card`, `Badge`, `Carousel`, `Dialog`, `Sheet`) to `DESIGN.md`.
   - Build the **Shared Shell (`SiteHeader`, `SiteFooter`)** and **Core Anchor Pages** (e.g., Home, Primary Listing, Auth) using `features/[name]/mock.ts` and the 3-tier responsive + Carousel rules.
3. **Detach Figma MCP immediately after Phase 0.**

### Phase 1: Remaining Pages via 0-Read Screenshots + `mock.ts`
- User shares screenshots of the remaining pages (`0` Figma reads).
- Register feature i18n namespaces in `i18n/request.ts`, then build **1 page/feature = 1 fresh subagent** (`features/[name]/` + `mock.ts` + `messages/{ar,en}/[name].json` + route page) using `DESIGN.md`, shared primitives, 3-tier responsive specs (`340px` / Medium / Big), and `shadcn/ui` Carousel.

### Phase 2: Pixel-Perfect Polish, 3-Tier Responsive QA & UI Freeze
- Compare every built page against the user's screenshots + `DESIGN.md` and fix any visual drift.
- Verify **Small (`340px`)**, **Medium (`768px`)**, and **Big (`1440px`)** in both **AR (RTL)** and **EN (LTR)** (zero overflow at `340px`, exact 2 / 3 / max card counts, working carousels).
- **UI Freeze Checkpoint:** Pass `npm run typecheck`, `npm run lint`, and `npm run build` with 0 errors and commit a clean `chore: ui-complete milestone` before connecting any backend.

### Phase 3: Backend API Audit (When Backend Arrives)
- Feed backend `.md` docs, Swagger/OpenAPI, or Postman collection (`backend-docs-to-api-audit`, `postman-api-audit`, or `browser-api-audit`) → generate `docs/api-audit/`.
- Write `docs/BACKEND_INTEGRATION_ROADMAP.md` mapping every screen/component to real endpoints and ordering work by difficulty. **Detach Postman MCP immediately after.**

### Phase 4: Difficulty-Ordered Backend Integration
Connect real APIs stage by stage, swapping `features/[name]/mock.ts` → `api.ts` / `hooks.ts` / `serverFetch` + exact backend types (never guessing shapes):
1. **Stage 1 — Public / Fixed-Data Pages:** Home, About, FAQ, Terms, Privacy, Public Listings & Details (`serverFetch`).
2. **Stage 2 — Full Auth:** Login, Register, OTP Verification, Forgot/Reset Password, `js-cookie` session, `proxy.ts` route protection.
3. **Stage 3 — Profile & User Settings:** Profile edit, Addresses, Change Password, Language preference, Notifications.
4. **Stage 4 — Core Business Flows:** Cart, Checkout, Hosted Payments/Wallet, My Courses/Orders/Bookings, Reviews, Socket.IO Realtime & FCM Push.

### Phase 5: Final Verification Gate & Push to GitHub
- Run `npm run typecheck`, `npm run lint`, `npm run build` (0 errors) + Playwright E2E (`npm run test:e2e`, logged to `.ai/test-results.log`).
- Merge to `main`, append progress to `.ai/progress.log`, and push to GitHub.

---

## 5. Token-Saving Model Routing (2-Model Rule)

We use **only 2 models** — `Hydrogen Medium` and `Neon Medium` (**no Pro tier**):

| Task | Model | Why |
| :--- | :--- | :--- |
| Standard pages from screenshots, `mock.ts` files, translation JSONs (`ar`/`en`), TypeScript types from `docs/api-audit/`, static pages, forms, hooks, Playwright E2E, quick per-task diff reviews | **Hydrogen Medium** | Default workhorse — handles ~75–80% of delivery at lowest credit cost |
| Phase 0 Figma → `DESIGN.md` + Core Pages, Phase 3 API Audit & `BACKEND_INTEGRATION_ROADMAP.md`, Orchestrator, Stage 2 Auth & Stage 4 Core Business / Payments, complex bugs | **Neon Medium** | High reasoning for architecture, design fidelity, and complex business logic without Pro burn |

### 5 Golden Rules to Cut Token Waste
1. **Never dump all docs into a prompt** — pass only `AGENTS.md` + `DESIGN.md` + 1 relevant rule file + the feature's screenshot or API audit section.
2. **Detach Figma MCP after Phase 0** — all remaining pages use `DESIGN.md` + 0-read user screenshots.
3. **1 feature = 1 fresh subagent** — prevents long-chat context bloat.
4. **Split i18n JSONs by feature** — subagents only read/write a small namespace file.
5. **Typed `mock.ts` → Direct `apiClient`/`serverFetch`** — zero UI rewrites when switching from mock data to live backend.
