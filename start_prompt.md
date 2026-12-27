# Start New Project Prompt (`Website-Factory`)

Use this file to bootstrap a **new, standalone client website project** from `Amr-Oraby/Website-Factory` (Next.js 16 + React 19 + TypeScript + Tailwind v4 + `next-intl` starter).

> **CRITICAL RULE:** **Never modify `Amr-Oraby/Website-Factory`.** Only read/copy its files. The new project must be a **completely independent repository** with no git history, fork relationship, or remote link to `Website-Factory`.

---

## Step 1 — Confirm Details With the User First

**Before creating anything**, ask the user for any detail below that was **not already specified** in their prompt:

1. **Project / GitHub repo name** (e.g., `my-client-site`)
2. **Repository visibility:** `private` or `public`
3. **Target local folder** (default: the current workspace folder — verify it is empty first, or confirm before copying)

*If the user already gave the name and visibility (e.g., "read `start_prompt.md` in `Website-Factory` and implement it with name `x` and a new `private` repo"), proceed directly without asking again.*

---

## Step 2 — Create the New Standalone GitHub Repo

Using the GitHub MCP `create_repository` tool:
- `name`: `<chosen-repo-name>`
- `private`: `true` (for `private`) or `false` (for `public`)
- `autoInit`: `false` (so the fresh initial commit pushes cleanly to `main`)
- `description`: `"<chosen-repo-name> initialized from Website-Factory base"`

---

## Step 3 — Copy the Code Without Any Git Connection

1. Clone `https://github.com/Amr-Oraby/Website-Factory.git` with `--depth 1` into a **temporary** directory (outside the target folder).
2. **Immediately delete** the temporary clone's `.git` directory so there is zero commit history or remote reference to `Website-Factory`.
3. Copy **all** files and folders (including dotfiles such as `.agents`, `.ai`, `.env.example`, `.gitignore`) into the target local folder.
4. Delete the temporary clone directory.

---

## Step 4 — Initialize Fresh Git Repo & Push

Inside the target local folder:
```bash
git init -b main
git remote add origin https://github.com/Amr-Oraby/<chosen-repo-name>.git
git add -A
git commit -m "chore: initial commit from Website-Factory base"
git push -u origin main
```

Verify:
- `git remote -v` points **only** to `https://github.com/Amr-Oraby/<chosen-repo-name>.git`
- `git status --short --branch` shows `main...origin/main` with a clean working tree
- Confirm `Amr-Oraby/Website-Factory` was **not** modified

---

## Step 5 — Install Dependencies & Start Dev Server

1. Copy `.env.example` to `.env.local` (if `.env.local` does not already exist).
2. Install dependencies:
   - Standard shell: `npm install`
   - Windows PowerShell (if script execution policy blocks `npm.ps1`): `npm.cmd install`
3. Start the Next.js dev server (`npm run dev` / `npm.cmd run dev`) in the background.
4. Reply to the user with:
   - The new GitHub repository URL and visibility (`private` / `public`)
   - The local dev server URL (e.g., `http://localhost:3000`)
   - Confirmation that `Website-Factory` was untouched and the new repo has no link to it

---

## Shortcut Usage

Next time, you can simply tell the AI:

> Read `start_prompt.md` in `Website-Factory` and implement it with name `<project-name>` and a new `private` repo.
