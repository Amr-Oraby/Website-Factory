# Pages, Filtering, UI & SEO Rules (Read On Demand)

> **When to read:** Creating or refactoring pages, URL filters/sorting/pagination, UI components, RTL layouts, or SEO metadata.
> **Note:** If `DESIGN.md` exists in the repo root, read it first — its tokens, component styles, and RTL/directionality strategy take precedence for visual implementation.

---

## 1. Page Composition & Server vs. Client Split

- Keep page files (`app/[locale]/.../page.tsx`) thin: fetch data (if Server Component), then compose section components.
- Split UI into small, focused components, but don't over-split. If a page imports more than ~6–8 components, group related ones into a section component (e.g., `ProductInfoSection`).
- Keep reusable cards and lists in the feature that owns them.
- Never mark an entire page `"use client"` because one part is interactive; extract only the interactive piece into a Client Component and pass initial server data as props.
- Client components needing live/updating data should use the feature's React Query hooks.

---

## 2. Filtering, Sorting, Search & Pagination

- Keep filters, sort, search query, and page number in **URL search params** so pages are shareable and server-renderable.
- Read params with `useSearchParams` in client components and awaited `searchParams` in server pages.
- Build API query strings with `URLSearchParams`.
- Include every filter param in the React Query `queryKey` so data refetches automatically when params change.
- Prefer a small reusable filter component (e.g., `UrlFilter`) that only updates the URL.

---

## 3. UI, Styling & RTL

- Use `components/ui/` primitives (`Button`, `Card`, `Dialog`, `Input`, `Select`, etc.) and `lucide-react` icons.
- Design mobile-first with responsive grids (e.g., `grid-cols-2 md:grid-cols-3 lg:grid-cols-4`).
- Use `next/image` for all content/product/listing images with proper `alt`, `sizes`, and placeholder handling.
- **RTL / LTR:** Default to logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) unless the project's `DESIGN.md` specifies otherwise.

---

## 4. Performance & SEO

- Export `generateMetadata` (title, description, Open Graph) on public/SEO-critical pages (home, categories, product/listing details, static content pages) using helpers in `features/[name]/seo.ts`.
- Add JSON-LD structured data (e.g., `Product` / `Offer`) on detail pages when requested.
- Keep `"use client"` boundaries small, optimize images, and use semantic HTML with accessible labels.
