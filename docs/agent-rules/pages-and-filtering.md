# Pages, Filtering, UI & SEO Rules (Read On Demand)

> **When to read:** Creating or refactoring pages, URL filters/sorting/pagination, UI components, 3-tier responsive grids, `shadcn/ui` Carousels, RTL layouts, or SEO metadata.
> **Note:** If `DESIGN.md` exists in the repo root, read it first — its tokens, component styles, and RTL/directionality strategy take precedence for visual implementation.

---

## 1. Page Composition, UI-First `mock.ts` & Server vs. Client Split

- Keep page files (`app/[locale]/.../page.tsx`) thin: fetch data (from `features/[name]/mock.ts` in Phases 0–2, or via `serverFetch` in Phase 4+), then compose section components.
- **UI-First `mock.ts` Rule:** Never hardcode mock arrays inline inside JSX. Keep mock datasets in `features/[name]/mock.ts` typed via `features/[name]/types.ts` and pass data into UI components as props so Phase 4 swaps `mock.ts` → `api.ts` / `hooks.ts` / `serverFetch` with zero UI rewrites.
- Split UI into small, focused components, but don't over-split. If a page imports more than ~6–8 components, group related ones into a section component (e.g., `ProductInfoSection`).
- Keep reusable cards and lists in the feature that owns them.
- Never mark an entire page `"use client"` because one part is interactive; extract only the interactive piece (e.g., Carousel, Filter Drawer, Form) into a Client Component and pass initial server data as props.
- Client components needing live/updating data should use the feature's React Query hooks.

---

## 2. Filtering, Sorting, Search & Pagination

- Keep filters, sort, search query, and page number in **URL search params** so pages are shareable and server-renderable.
- Read params with `useSearchParams` in client components and awaited `searchParams` in server pages.
- Build API query strings with `URLSearchParams`.
- Include every filter param in the React Query `queryKey` so data refetches automatically when params change.
- Prefer a small reusable filter component (e.g., `UrlFilter`) that only updates the URL.

---

## 3. 3-Tier Responsive Grids, `shadcn/ui` Carousels & RTL

- Use `components/ui/` primitives (`Button`, `Card`, `Carousel`, `Dialog`, `Input`, `Select`, etc.) and `lucide-react` icons.
- **3-Tier Responsive System (Down to `340px`):** Build responsive while coding with dedicated font sizes, paddings, gaps, and spacing for every tier:
  - **Small (`340px` – `767px`):** **2 columns** (`grid-cols-2`, compact padding & `gap-3`, zero horizontal overflow at `340px`).
  - **Medium (`768px` – `1023px`):** **3 columns** (`md:grid-cols-3`, `md:gap-4`, tablet spacing).
  - **Big (`≥ 1024px` / `xl`):** **Max columns per design (`3`, `4`, or `5` cols)** (`lg:grid-cols-4` or `xl:grid-cols-5`, exact Figma desktop spacing).
- **Horizontal Card Rows = `shadcn/ui` Carousel:** For all side-by-side card showcases/sliders (Featured Products/Courses, Categories, Consultants, Testimonials, Related Items), use **`shadcn/ui` Carousel** (`components/ui/carousel.tsx` backed by `embla-carousel-react`) with RTL direction (`opts={{ direction: locale === "ar" ? "rtl" : "ltr", align: "start" }}`) and responsive slide sizing (`basis-1/2` Small, `md:basis-1/3` Medium, `lg:basis-1/4` or `xl:basis-1/5` Big).
- Use `next/image` (or local `/images/*` assets with explicit `width`/`height` and `alt`) with proper responsive `sizes`.
- **Strict Bilingual RTL / LTR Parity (`ar` + `en`) on Every Component:**
  - Always use **valid Tailwind v4 logical utilities**: `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`, `border-s`, `border-e`, `rounded-ss-`, `rounded-se-`, `rounded-es-`, `rounded-ee-`. Never use physical `ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right` or invalid shorthand like `rounded-te-`.
  - Wrap the app in Radix `DirectionProvider` (`dir={locale === "ar" ? "rtl" : "ltr"}`) so drawers, modals, tabs, and menus mirror cleanly.
  - **Mirror directional icons AND directional hero/banner/editorial images** (`rtl:-scale-x-100` or `ltr:-scale-x-100` depending on source asset orientation) when changing locale so subjects always face the text in both `ar` and `en`. Never mirror logos, text-bearing graphics, currency marks, checkmarks, stars, or search icons.
  - Wrap phone numbers, emails, and numeric codes in `dir="ltr"` with `tabular-nums`, and verify **both `/ar` and `/en`** after every component/page change.

---

## 4. Performance & SEO

- Export `generateMetadata` (title, description, Open Graph) on public/SEO-critical pages (home, categories, product/listing details, static content pages) using helpers in `features/[name]/seo.ts`.
- Add JSON-LD structured data (e.g., `Product` / `Offer`) on detail pages when requested.
- Keep `"use client"` boundaries small, optimize images, and use semantic HTML with accessible labels.
