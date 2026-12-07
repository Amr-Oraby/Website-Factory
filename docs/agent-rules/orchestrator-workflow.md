# Orchestrator, Subagents & Token-Saving Workflow (Read On Demand)

> **When to read:** Planning feature delegation, spawning subagents, reviewing completed tasks, or generating project-specific helper scripts/hooks.

---

## 1. Before Fanning Out Subagents (Freeze Shared Files)

Merge these shared changes to `main` **before** launching parallel subagents or worktrees:
1. `app/globals.css` (design tokens from `DESIGN.md`)
2. `i18n/request.ts` (register all feature namespaces upfront + create empty `messages/{ar,en}/{feature}.json` files)
3. Shared layout shell (`components/layout/Header.tsx`, `Footer.tsx`)
4. `proxy.ts` (`PROTECTED_PREFIXES`)

---

## 2. Subagent Delegation Template (Minimal Context)

Give every subagent a **tight, isolated brief** so it never wastes tokens reading unrelated files:

```text
Role: Build `features/<name>/`
Model: Hydrogen Medium (easy tasks & normal features) OR Neon Medium (complex/big features only — no Pro)

Read ONLY these files first:
1. AGENTS.md
2. docs/agent-rules/<1-relevant-guide>.md
3. DESIGN.md (sections relevant to <name>)
4. docs/api-audit/<exact-section-for-name>.md

Scope:
- Create/edit ONLY: features/<name>/, app/[locale]/<route>/, messages/ar/<name>.json, messages/en/<name>.json
- Do NOT edit shared files (app/globals.css, i18n/request.ts, shared layout).
- Use apiClient / serverFetch + js-cookie (no app/api/ BFF routes).
- Wire @/lib/toast on mutations and handle loading, error, and empty states.

Done when:
- npm run typecheck && npm run lint pass with 0 errors.
- Return a short summary of files changed and any open edge cases.
```

---

## 3. Quick Per-Task Review Checklist (Run on Hydrogen Medium)

After a subagent finishes, run a fast 30-second check before committing:
- [ ] Every `t("...")` key exists in **both** `messages/ar/<feature>.json` and `messages/en/<feature>.json`.
- [ ] No `React.FC`, no `any`, no hardcoded colors outside `globals.css`, and all `params`/`searchParams` are awaited.
- [ ] Uses `apiClient` / `serverFetch` + `js-cookie` (`setAuthSession` / `clearAuthSession`) — no BFF routes.
- [ ] Every mutation shows `@/lib/toast` feedback and invalidates React Query keys.
- [ ] Logical RTL classes (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) used where needed.

---

## 4. On-Demand Script & Hook `.md` Templates

Instead of maintaining brittle static scripts across projects, ask **Hydrogen Medium** to generate them only when needed:

### A. Dev Server Health Check (`scripts/init-env.ps1`)
> Generate a PowerShell script that starts `npm.cmd run dev` in the background, polls `http://127.0.0.1:3000/en` and `/ar` until HTTP 200 (timeout 60s), and prints ready status.

### B. Key-Screen Screenshot Capture (`e2e/capture-key-screens.spec.ts`)
> Generate a Playwright test that visits `[list of 4–5 key routes]` in both `/en` and `/ar` at Desktop (`1440x900`) and Mobile (`390x844`), saving PNGs to `.ai/screenshots/` for quick visual inspection against `DESIGN.md`.

### C. Lightweight Quality Hook (Global / Optional)
- **Post-edit check:** Verify touched `.tsx` files have matching keys in `messages/ar/` and `messages/en/`, and no `React.FC`.
- **Pre-push gate:** Run `npm run typecheck && npm run lint && npm run build`.
