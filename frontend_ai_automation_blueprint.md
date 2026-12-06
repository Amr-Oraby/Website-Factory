# Frontend AI Factory — Senior Engineer's Automation Blueprint

A complete, production-grade AI automation system for building customer-facing **e-commerce and service websites** (Auth, Home/Static, Catalog & Product Details, Cart & Checkout/Payments, Profile, Push Notifications, Animations, Responsive + RTL).

This blueprint upgrades your senior engineer's workflow and connects **every item from your AI checklist** — both what you already know (Hooks, OpenSpec, Context Hygiene, Skills, Model Routing, Git Worktrees) and the 5 concepts you are learning next (**Advanced Context Engineering, Visual Verification Loop, Ralph Wiggum Loop, Long-Running Agent Harnesses, and Plugins**).

---

## 1. End-to-End Automation Architecture

```mermaid
flowchart TD
    P0["Phase 0: Bootstrap\nStarter Template + Frontend Factory Plugin"] --> P1A
    P0 --> P1B
    P0 --> P1C

    subgraph P1["Phase 1: Truth & Context Extraction (Day 0)"]
        P1A["Figma MCP (≤ 20 reads)\n→ DESIGN.md"]
        P1B["Postman / Newman Audit\n→ docs/api-audit/*"]
        P1C["Requirements + Audit\n→ BRD-human.md & BRD-ai.md"]
    end

    P1A & P1B & P1C --> P2["Phase 2: Deep Master Plan\nOpenSpec Changes + feature_list.json\n(Reasoning / Pro Model)"]

    P2 --> P3

    subgraph P3["Phase 3: Parallel Autonomous Execution"]
        W1["Worktree 1: Auth + Profile"]
        W2["Worktree 2: Home + Static"]
        W3["Worktree 3: Catalog + Details"]
        W4["Worktree 4: Cart + Payments + Push"]
        RW["Ralph Wiggum Loop + Harness\n(.ai/progress.log + Rate-Limit Hook)"]
        W1 & W2 & W3 & W4 --- RW
    end

    P3 --> P4

    subgraph P4["Phase 4: Automated Verification Gates"]
        V1["Code Gate: tsc + lint + build + i18n check"]
        V2["Functional Gate: Playwright E2E\n→ .ai/test-results.log"]
        V3["Visual Verification Loop:\nDesktop/Mobile + RTL vs DESIGN.md"]
        V1 --> V2 --> V3
    end

    V3 --> P5["Phase 5: Merge Worktrees & Ship"]
```

---

## 2. Phase 0 — What to Start Every Project With (Your Reusable Boilerplate)

Never ask AI to set up the same foundation from scratch on every project. Maintain **one private GitHub template repo** (`nextjs-storefront-starter`) with these pre-wired:

### Base Infrastructure (Pre-Installed)
- **Framework:** Next.js (App Router, async `params`/`searchParams`, Server Components by default) + TypeScript strict mode.
- **Styling & Motion:** Tailwind v4 (`@theme inline`), `shadcn/ui` primitives, `framer-motion` (or CSS motion presets) with `prefers-reduced-motion` support.
- **i18n & RTL:** `next-intl` pre-configured for `ar` (RTL) + `en` (LTR), with **split translation namespaces** (`messages/en/auth.json`, `messages/en/cart.json`, etc.) — *critical so parallel Git Worktree agents never get merge conflicts on one giant JSON file!*
- **Data & Auth:** BFF API proxy (`app/api/proxy/[...path]`), `serverGet` helper, React Query provider, `httpOnly` cookie session handler, and unified toast helper.
- **Testing & Logs:** Playwright pre-configured with mobile (`390x844`), tablet (`768x1024`), and desktop (`1440x900`) viewports, plus an empty `.ai/` folder (`progress.log`, `test-results.log`, `checkpoint.json`).

### Reusable Core Feature Blueprints
Since most of your projects share the same domain modules, keep lightweight reference specs for them inside your starter rules:

| Feature Module | Standard Scope | What Changes Per Project |
| :--- | :--- | :--- |
| **Auth** | Login, Register, OTP/Reset Password, Session Refresh, Protected Routes | Auth method (Phone OTP vs Email/Password), backend token fields |
| **Home & Static** | Hero, Category/Service Grid, Featured Slider, Testimonials, About/Terms/Contact | Visual layout from `DESIGN.md`, home feed endpoint |
| **Catalog & Details** | Filter/Sort/Pagination via URL params, Search, Gallery, Variants, Reviews | Filter schema, card design, variant attributes |
| **Cart & Payments** | Add/Update/Remove, Coupons, Address, Checkout, Payment Gateway Redirect/Webhook | Payment provider (Stripe, Tap, Paymob, Moyasar), order payload |
| **Profile** | Edit Info, Orders/Bookings History, Addresses, Favorites/Wishlist, Security | Profile fields & status enums |
| **Push Notifications** | Notification Bell + Unread Count + Web Push / FCM permission & service worker | Notification event types & deep links |

---

## 3. Phase 1 — Context & Truth Extraction (Upgrading Your Senior's Process)

Before writing a single feature, run 3 automated discovery steps so the AI has **100% ground truth** and zero hallucinations.

### 3.1 Figma MCP → `DESIGN.md` (Budget-Safe ≤ 20 Reads Strategy)
Free Figma MCP plans are rate-limited (often ~20 reads/month or tight call quotas). Never let an agent randomly browse Figma frames. Enforce a strict **6-to-8 call extraction budget**:
1. **Call 1:** Fetch file metadata & page list (`get_file` / top-level nodes) to identify the Design System page + 4–5 key screens (Home, Listing/Product, Details, Auth, Checkout/Profile).
2. **Call 2:** Extract all **Variables / Styles** (colors, typography, radii, shadows, spacing).
3. **Calls 3–7:** Fetch only the **5 highest-signal desktop + mobile screens** (never fetch redundant variants like empty/error modals unless unique).
4. **Output:** Write `DESIGN.md` (strict as-is token map, typography scale, spacing rules, component geometry, RTL notes) and immediately map tokens into `app/globals.css`.

> [!TIP]
> Once `DESIGN.md` and `globals.css` are generated, **disable/detach Figma MCP** during implementation so coding agents never burn your remaining quota.

### 3.2 Postman Full Runtime Audit → `docs/api-audit/`
Never trust static Postman descriptions alone—run the actual collection (via Newman CLI or Postman MCP) against the staging/dev server:
- Hit **every single endpoint** (public + authenticated).
- Capture: exact URL, HTTP method, required headers, query filters/pagination params, live `200`/`201` JSON response shapes, and `400`/`401`/`422` error shapes.
- Generate structured files (just like you already have in `plateshub`):
  - `docs/api-audit/01-executive-summary.md`
  - `docs/api-audit/02-complete-endpoint-inventory.md`
  - `docs/api-audit/03-response-schemas.md`
  - `docs/api-audit/04-errors-and-backend-issues.md`
  - `docs/api-audit/05-auth-and-request-flows.md`

### 3.3 Dual BRDs (Human + AI)
From the client brief + Figma screens + API audit, generate **two distinct BRDs**:
- **`docs/BRD-human.md` (For You — 1–2 pages):** Plain-language business overview, user journeys, monetization/payment flow, edge cases, and open questions for the client/backend team.
- **`docs/BRD-ai.md` (For Agents — Dense Reference):** Exact business rules, state transitions (e.g., `pending → paid → shipped → cancelled`), permission matrix (guest vs. logged-in), API-to-screen mapping, and non-negotiable acceptance criteria.

### 3.4 Advanced Context Engineering & Hygiene
You already use `AGENTS.md` + `docs/agent-rules/*.md` (great!). Level it up with **Advanced Context Engineering**:
- **Keep `AGENTS.md` under ~120 lines:** Only universal rules + a **Read-On-Demand table** pointing to `docs/agent-rules/`.
- **Context Isolation:** Never dump the whole API audit into every prompt. Each OpenSpec task explicitly lists the exact 2–3 files the agent must read.
- **Compaction-Safe State:** All progress lives on disk (`.ai/progress.log`, `feature_list.json`), never only in chat memory.

---

## 4. Custom Skills to Build (and Package as a Plugin)

Build these **7 focused Skills** once, then bundle them together with your `AGENTS.md` template, `docs/agent-rules/`, and Hooks into a single **Antigravity Plugin** (`frontend-factory-plugin`) so every new project gets your entire setup instantly.

| Skill Name | Purpose | Trigger / When to Use |
| :--- | :--- | :--- |
| `figma-budget-extractor` | Enforces ≤ 8 Figma MCP calls, extracts tokens/typography/components, writes `DESIGN.md` + `app/globals.css`. | Day 0 (Design setup) |
| `postman-runtime-auditor` | Runs Postman collection via Newman/MCP, documents every endpoint, live schema, filter, and error into `docs/api-audit/`. | Day 0 (Backend discovery) |
| `dual-brd-architect` | Synthesizes client notes + Figma + API audit into `BRD-human.md` and `BRD-ai.md`. | Day 0 (Business alignment) |
| `master-planner-openspec` | Converts `BRD-ai.md` + `DESIGN.md` + `api-audit` into ordered OpenSpec changes + `feature_list.json` + worktree dependency graph. | Day 1 (Planning) |
| `storefront-feature-builder` | Scaffolds `features/[name]/` (`types.ts`, `api.ts`, `hooks.ts`, `schemas.ts`, `components/`), adds AR+EN keys, wires toast & states. | Implementation phase |
| `visual-verification-loop` | Uses Playwright/Browser to screenshot Desktop (`1440px`), Mobile (`390px`), AR (RTL) & EN (LTR); compares against `DESIGN.md`; loops fixes up to 3x. | After every UI feature |
| `integrations-kit` | Standardized patterns for Payment Gateways (redirect/webhook/callback states), Push Notifications (FCM/Web Push), and Micro-animations. | When building checkout / notifications |

---

## 5. Exact Agent Hooks to Build

Hooks turn "hope the AI remembers" into **deterministic, automatic enforcement**.

### 1. Figma Budget Guard (`PreToolUse` on Figma MCP)
- Tracks call count in `.ai/figma-reads.count`.
- Warns at call 12, **blocks** at call 18 so you always keep a safety buffer on the 20-read free tier.

### 2. Fast Quality & i18n Guard (`PostToolUse` on file edit/write)
- Whenever a `.tsx` file is edited, runs a lightweight script checking:
  - Every `t('...')` key exists in **both** `ar` and `en` message files.
  - No forbidden patterns (`React.FC`, hardcoded hex colors outside `globals.css`, missing `await params`).
  - Fast `tsc --noEmit` check on touched modules.

### 3. Rate-Limit & Crash Recovery Hook (`OnError` / Outer Wrapper)
- Detects `429` / quota / rate-limit errors.
- Automatically writes the current task ID, active worktree branch, and last completed step to `.ai/checkpoint.json`.
- Commits WIP safely (`git commit -m "wip: checkpoint before rate-limit"`).
- Executes exponential backoff (e.g., 60s → 180s → 300s) or automatically routes to a fallback model tier, then resumes from `.ai/checkpoint.json`.

### 4. Verification & Logging Stop-Hook (`Stop` / Harness Gate)
- **Prevents the agent from declaring "Done"** unless:
  1. `npm run build` and `npm run lint` pass with 0 errors.
  2. Relevant Playwright E2E test passes.
  3. `.ai/progress.log` and `.ai/test-results.log` are appended with timestamp, commit hash, and pass/fail summary.

---

## 6. Long-Running Execution Engine (Your Next 5 Learning Topics in Action)

This is where your **unchecked checklist items** turn your workflow from "fast" into "semi-autonomous factory":

### 6.1 Effective Harness for Long-Running Agents
Split execution into two distinct roles (Anthropic's proven pattern):
1. **Initializer Agent (Runs Once in Phase 2):**
   - Reads `BRD-ai.md`, `DESIGN.md`, and `docs/api-audit/`.
   - Creates `feature_list.json` — a flat, prioritized list of 30–60 atomic features/user stories, each with explicit `verification_steps` and `"passes": false`.
   - Creates `.ai/progress.log` and `scripts/init-env.ps1` (starts dev server + verifies health).
2. **Coding Agent (Runs Repeatedly in Phase 3):**
   - At the start of every session: reads `.ai/progress.log` + `git log -n 5` + `feature_list.json`.
   - Picks **1** highest-priority feature where `"passes": false`.
   - Implements → runs tests → runs visual verification → commits cleanly → flips `"passes": true` → appends to `.ai/progress.log`.

### 6.2 The Ralph Wiggum Loop (Fresh Context, Zero Rot)
Instead of running one giant 200-turn chat that degrades in quality:
- Run an outer script (PowerShell/Node) that loops while `feature_list.json` still has `"passes": false`:
  ```text
  while (has_incomplete_features) {
    1. Spawn fresh agent session with minimal prompt:
       "Read .ai/progress.log and feature_list.json. Complete the next 1 failing feature."
    2. Agent implements, verifies, commits, updates logs.
    3. If rate-limited -> sleep & retry from .ai/checkpoint.json.
    4. Exit session -> fresh context window for the next feature!
  }
  ```
- **Why it works:** Every feature gets a **100% clean context window**, guided only by disk state (`progress.log` + `feature_list.json` + OpenSpec).

### 6.3 Git Worktrees + Parallel Agents (Zero-Conflict Strategy)
Run 3–4 independent worktrees in parallel **only after Phase 0 & shared layout/types are merged to `main`**:
- `wt-auth-profile` → `features/auth/`, `features/profile/`, `messages/*/auth.json`, `messages/*/profile.json`
- `wt-home-static` → `features/home/`, `features/static/`, `messages/*/home.json`
- `wt-catalog` → `features/products/`, `features/categories/`, `messages/*/catalog.json`
- `wt-checkout` → `features/cart/`, `features/checkout/`, `features/notifications/`

> [!IMPORTANT]
> **Golden Rule for Parallel Worktrees:** Never let two parallel worktrees edit the same shared file (`app/globals.css`, `SiteHeader.tsx`, or a single monolithic `messages/en.json`). Split translation files by feature namespace and freeze shared layout shell before fanning out.

### 6.4 Visual Verification Loop
After a feature passes TypeScript and Playwright functional tests:
1. Playwright captures screenshots of the route in **4 states**: Desktop EN, Desktop AR (RTL), Mobile EN (`390px`), Mobile AR (`390px`).
2. A multimodal vision pass inspects the screenshots against `DESIGN.md` rules (checking overflow, RTL icon mirroring, alignment, contrast, spacing, broken images).
3. If issues exist → agent patches CSS/layout and re-captures (max 3 iterations) → logs final verdict to `.ai/test-results.log`.

### 6.5 Cost & Model Routing Strategy
Don't burn expensive reasoning models on boilerplate:

| Phase / Task | Recommended Model Tier | Why |
| :--- | :--- | :--- |
| Figma → `DESIGN.md`, Dual BRDs, Master Plan (`feature_list.json`), Debugging tricky bugs | **High / Pro (Reasoning)** | Architectural accuracy saves 10x rework later |
| Feature implementation, Hooks, Forms, API integration, Visual QA fixes | **Standard / Balanced** | Best speed-to-quality ratio for daily coding |
| Translation file updates, Playwright boilerplate, Log summaries, Simple static pages | **Fast / Lite** | Instant & ultra-cheap |

---

## 7. Your 4-Week Build & Learning Roadmap

Build your automation system **while** checking off the remaining 5 items in your screenshot:

- **Week 1 — Starter Repo + Advanced Context Engineering**
  - Create your `nextjs-storefront-starter` template with split i18n namespaces (`messages/{locale}/{feature}.json`).
  - Refine `AGENTS.md` + `docs/agent-rules/` and build the `figma-budget-extractor` + `postman-runtime-auditor` + `dual-brd-architect` skills.
- **Week 2 — Long-Running Harness + Ralph Wiggum Loop + Hooks**
  - Create the `feature_list.json` schema, `.ai/progress.log`, `.ai/test-results.log`, and `.ai/checkpoint.json`.
  - Build the Rate-Limit Recovery Hook, i18n Sync Hook, and Verification Stop-Hook.
  - Test a small 5-feature Ralph Wiggum loop on a dummy branch.
- **Week 3 — Visual Verification Loop**
  - Add a Playwright screenshot capture script (`desktop/mobile` × `ar/en`).
  - Build the `visual-verification-loop` skill to inspect screenshots against `DESIGN.md` and auto-fix RTL/responsive issues.
- **Week 4 — Package as a Plugin**
  - Bundle all 7 skills, hooks, `AGENTS.md` rules, and MCP configs into **`frontend-factory-plugin`**.
  - Run it end-to-end on your next real e-commerce/service project and refine based on what broke!
