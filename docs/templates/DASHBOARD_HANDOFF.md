# <Project Name> — Admin Dashboard Handoff Document

> **Purpose:** Functional, data, and UI/UX handoff for building the **Admin Dashboard** in a separate repository based on a read-only analysis of the customer-facing storefront.
> **Tagging Legend:**
> - `[CODE]` — Observed directly in source files (with file path, symbol, and line).
> - `[INFERRED]` — Reasoned from UI copy, types, or component structure (with confidence: `high` / `medium` / `low`).
> - `[UNKNOWN]` — Not present or determinable from the codebase.

---

## 0. Executive Summary

Briefly describe the business model, primary channels, payment/wallet rules, and current backend status (live vs. mock).

---

## 1. Actors & Access Control

| Actor | Capabilities in Storefront | Guards / Checks in Code | Tag |
| :--- | :--- | :--- | :--- |
| **Visitor (Guest)** | Public catalog & static pages | `proxy.ts` | `[CODE]` |
| **Registered User** | Protected routes, orders, profile | `access_token` cookie | `[CODE]` |
| **Admin / Management** | Approvals, status transitions, payouts | Belongs to Admin repo | `[INFERRED]` |

---

## 2. Storefront Sitemap

| Path (`/[locale]/...`) | Purpose | Data Shown | Auth Required | Source File |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Home | Hero, featured sections | No | `app/[locale]/page.tsx` |

---

## 3. Core Business Flows

For each flow (Auth, Catalog, Checkout/Payments, Profile, Notifications, etc.), document:
- **Trigger & Preconditions**
- **Step-by-step user & system actions**
- **State changes & Admin touchpoints** (what the Admin Dashboard must approve, edit, or monitor)
- **Error / edge cases**
- **Implemented vs. Stubbed / Backend-Pending**

---

## 4. Entities & Admin Operations Needed

List every core entity (Users, Items/Products, Orders/Requests, Wallet/Withdrawals, CMS Pages, Settings) and the CRUD/moderation actions the Admin Dashboard needs to support.
