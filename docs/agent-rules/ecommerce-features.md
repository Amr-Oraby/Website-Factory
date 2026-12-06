# E-Commerce Storefront Features (Read On Demand)

> **When to read:** ONLY if the current project includes e-commerce storefront features (`products`, `cart`, `wishlist`, `checkout`, `orders`, `addresses`, `reviews`, `coupons`).
> **Skip this file** if the project is not an e-commerce store (e.g., classifieds/listings marketplace, SaaS, or content site).

---

## 1. Typical E-Commerce Features

`auth`, `products`, `categories`, `search`, `cart`, `wishlist`, `checkout`, `orders`, `profile`, `addresses`, `reviews`, `coupons`, `notifications`.

---

## 2. Core Storefront Pages

| Page | Rendering | Notes |
| :--- | :--- | :--- |
| Home | Server | Banners, featured categories, best sellers |
| Product listing / category | Server + client filters | Filters and sorting sync with URL search params |
| Product details | Server + client actions | Gallery, info, reviews, add to cart, wishlist |
| Search | Server results + client search bar | Query lives in the URL |
| Cart | Client | Uses cart hooks |
| Checkout | Client form inside protected page | Address, shipping, payment, coupon, order summary |
| Orders / Order details | Server (protected) | Order status shown with a badge |
| Profile / Addresses / Wishlist | Protected, mixed | Forms are client components |
| Login / Register | Client forms | Calls backend via `apiClient` + `setAuthSession` |

Common interactive Client Component islands:
- `AddToCartButton`, `QuantitySelector`, `WishlistButton`
- `ProductFilters`, `SortSelect`, `SearchBar`
- `CartDrawer`, `CartItemsList`, `CheckoutForm`
- `ReviewForm`, `AddressForm`, `LoginForm`, `RegisterForm`

---

## 3. Cart, Wishlist & Checkout Rules

- **Cart** and **wishlist** are separate features with their own `api.ts`, `hooks.ts`, and `types.ts`.
- Mutations (`useAddToCart`, `useUpdateCartItem`, `useRemoveFromCart`, `useToggleWishlist`) must show a `@/lib/toast` notification (`toast.create` / `toast.delete` / `toast.success` / `toast.error`) and invalidate the relevant React Query keys.
- Display the header cart item count directly from the cart query; keep it in sync via invalidation (no duplicated client state).
- **Guest vs. logged-in behavior:** Follow whatever the backend supports. Ask the user if unclear; never invent a merge strategy.
- **Checkout** requires `schemas.ts`. On success, redirect to an order confirmation page and invalidate the cart query.
- **Pricing truth:** Prices, totals, discounts, and shipping are always computed by the backend. The frontend only displays them.
