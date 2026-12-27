# Next.js Storefront & Service Site: Project Rules

Reusable engineering rules for customer-facing Next.js applications (e-commerce storefronts, marketplaces, service & booking portals). Keep code **simple, readable, and consistent**.

---

## 1. Read-On-Demand Rule Index (Context Hygiene)

Do **not** load every rule file upfront. Inspect the current task and read **only** the relevant guides:

| Condition / Task | File to Read |
| :--- | :--- |
| Integrating backend APIs, `js-cookie` auth, React Query hooks, or `serverFetch` | [docs/agent-rules/api-and-auth.md](docs/agent-rules/api-and-auth.md) |
| Building forms (`react-hook-form`, `zod`, `FormData` file uploads) | [docs/agent-rules/forms-and-validation.md](docs/agent-rules/forms-and-validation.md) |
| Composing pages, URL filters/sorting/pagination, UI/RTL, or SEO | [docs/agent-rules/pages-and-filtering.md](docs/agent-rules/pages-and-filtering.md) |
| **ONLY if** project has e-commerce flows (`cart`, `wishlist`, `checkout`, `orders`, `coupons`) | [docs/agent-rules/ecommerce-features.md](docs/agent-rules/ecommerce-features.md) |
| **ONLY if** project has hosted payment gateways, verification loops, or wallets | [docs/agent-rules/payments-and-wallet.md](docs/agent-rules/payments-and-wallet.md) |
| **ONLY if** project has Socket.IO real-time rooms or FCM Web Push notifications | [docs/agent-rules/realtime-and-push.md](docs/agent-rules/realtime-and-push.md) |
| Building core modules (`auth`, `home`, `catalog`, `cart`/`payments`, `profile`, `notifications`) | [docs/agent-rules/core-modules.md](docs/agent-rules/core-modules.md) |
| Delegating features to subagents, model routing, or quick task reviews | [docs/agent-rules/orchestrator-workflow.md](docs/agent-rules/orchestrator-workflow.md) |
| Visual design, tokens, typography, or RTL rules (if present) | `DESIGN.md` (takes precedence for UI/styling) |
| Backend endpoints & live JSON schemas (if present) | `docs/api-audit/` |
| Master plan, staged backend roadmap & screen→API map (if present) | `docs/MASTER_PLAN.md`, `docs/BACKEND_INTEGRATION_ROADMAP.md` |
| Human-friendly architecture & feature onboarding guides (if present) | `docs/guides/` (template: `docs/templates/FEATURE_GUIDE.md`) |
| Active specs, task state, & logs | `openspec/`, `feature_list.json`, `.ai/progress.log` |

---

## 2. Universal Core Rules

- **Simplicity first:** Write straightforward, readable code. No unnecessary abstractions or over-engineering.
- **Server by default:** Pages are Server Components by default. Use `"use client"` only on small interactive islands, never the whole page.
- **Functional components only:** Always use `export function MyComponent(props: MyProps)`. Never use `React.FC` or `React.FunctionComponent`.
- **UI-First `mock.ts` → Staged Backend:** During UI phases (Phases 0–2), keep typed placeholder data in `features/[name]/mock.ts` (never hardcoded inline in JSX) so Phase 4 swaps `mock.ts` → real `api.ts`/`hooks.ts`/`serverFetch` in difficulty order (Public → Auth → Profile → Core Business) with zero UI rewrites.
- **3-Tier Responsive (`340px` Small / Medium / Big) & `shadcn/ui` Carousel:** Build responsive while coding across Small (`340px+`, 2-col card grids), Medium (`md`, 3-col card grids), and Big (`lg`/`xl`, max 3–5 cols per design), each with its own font sizes, paddings, and gaps. Use **`shadcn/ui` Carousel** (`components/ui/carousel.tsx`, RTL-aware) for all horizontal side-by-side card rows.
- **Strict Bilingual RTL/LTR Parity (`ar` + `en`) on Every Step:** Care about RTL/LTR alignment, flex/grid direction, and visual mirroring in **every single component and page**:
  - Use **only valid Tailwind v4 logical utilities** (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-ss-`, `rounded-se-`, `rounded-es-`, `rounded-ee-`) — never physical `ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right`.
  - Wrap the app in Radix `DirectionProvider` (`dir={locale === "ar" ? "rtl" : "ltr"}`) and pass `direction: isRtl ? "rtl" : "ltr"` to every `shadcn/ui` Carousel.
  - **Mirror directional icons AND directional hero/banner/editorial images** (`rtl:-scale-x-100` or `ltr:-scale-x-100` based on native asset orientation) when switching locales so subjects/illustrations always face the copy in both `ar` and `en`. Never mirror logos, text-bearing graphics, currency symbols, checkmarks, stars, or search icons.
  - Keep phone numbers, emails, and codes wrapped in `dir="ltr"` with `tabular-nums`, and verify **both `/ar` and `/en`** before finishing any step.
- **Never guess backend data:** Always verify real endpoints and JSON response shapes (from `docs/api-audit/` or Postman) before writing types or API code.
- **Next.js 15+ async params:** Page `params` and `searchParams` are Promises and MUST be awaited (`const { id } = await params;`).
- **Motion:** Use `framer-motion` presets from `@/lib/motion` or CSS transitions; respect `prefers-reduced-motion`.

---

## 3. Feature Folder Structure & Parallel Worktrees

Every feature lives in `features/[feature-name]/` (e.g., `auth`, `profile`, `home`, `categories`, `products`, `cart`, `checkout`, `notifications`):

```text
features/[feature-name]/
├── components/     # Feature-specific UI components
├── mock.ts         # Typed mock data for UI-first Phases 0-2 (replaced in Phase 4)
├── api.ts          # API functions via apiClient (omit for unauthenticated server features)
├── hooks.ts        # React Query hooks (omit for unauthenticated server features)
├── types.ts        # Exact backend & component types (always required)
├── utils.ts        # Feature helpers (keep components & pages thin)
├── seo.ts          # generateMetadata helpers & JSON-LD
└── schemas.ts      # Zod schemas (ONLY if the feature has a form)
```

- Shared, feature-agnostic UI lives in `components/ui/` and `components/layout/`.
- Avoid importing components across different `features/*/components/` folders; compose them in pages instead.
- **Server-Side Unauthenticated Exception:** Public server-rendered features (e.g., `home`, `categories`, `about`) fetch directly in Server Components via `serverFetch('endpoint')` and omit `api.ts` / `hooks.ts`.
- **Parallel Worktree Rule:** Never edit shared files (`app/globals.css`, `i18n/request.ts`, shared layout) from parallel feature worktrees.

---

## 4. Split Translations (`next-intl`) & User Feedback

- **Split Namespaces:** Translations live in `messages/{locale}/{feature}.json` (e.g., `messages/en/auth.json`, `messages/ar/auth.json`). Register new namespaces in `i18n/request.ts` before fanning out worktrees.
- **CRITICAL (`MISSING_MESSAGE`):** Add translation keys to **BOTH** `messages/ar/{feature}.json` and `messages/en/{feature}.json` before building UI.
- Use `getTranslations` / `getLocale` from `next-intl/server` in async Server Components, and `useTranslations` in Client Components only.
- **User feedback:** Use `@/lib/toast` (`toast.create`, `toast.delete`, `toast.success`, `toast.error`, `toast.info`) on every API mutation, and handle loading, error, and empty states in every query-driven component.

---

## 5. Verification & Git Workflow

Before marking any task complete:
1. Run `npm run typecheck`, `npm run lint`, and `npm run build` with 0 errors.
2. Run relevant Playwright tests (`npm run test:e2e`) and log results to `.ai/test-results.log`.
3. Commit with a conventional message (`feat: ...`, `fix: ...`) and append progress to `.ai/progress.log`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
