# Payments, Gateways & Wallet Rules (Read On Demand)

> **When to read:** Implementing hosted payment gateways (HyperPay, Moyasar, MyFatoorah, Tabby, Tamara, Stripe), payment verification callbacks, wallet top-ups, deposits, or bank withdrawals.

---

## 1. Golden Financial Safety Rules

- **Never trust a redirect URL as payment success:** Returning from a hosted gateway (`?payment_return=1`) only means the user came back. Always call `POST .../payment/verify` and show financial success **only** when the backend confirms `status === "completed"`.
- **Never compute money on the frontend:** Always display server-returned totals, fees, VAT, discounts, and balances.
- **Use `Idempotency-Key: <uuid>`** on every financial creation mutation (`charge`, `withdraw`, `subscribe`, `deposit`, `purchase-request`).
- **Disable auto-retries on financial & price-locked mutations:** Always set `retry: false` on React Query payment/deposit/bid mutations and disable submit buttons while `isPending`.

---

## 2. Hosted Gateway Checkout Pattern

1. **Method Selection (`PaymentMethodSelector`):**
   - Fetch available gateways & brands dynamically from the backend (`GET .../payment/methods/with-brands`).
   - Hide `wallet` when the flow is topping up the wallet or paying a gateway-only fee (`excludeWallet={true}`).
   - Enforce `min_amount` / `max_amount` limits dynamically per gateway.
   - Require a card brand (`brandKey`) dynamically whenever the selected gateway returns `brands.length > 0` — never hardcode gateway names like `["hyperpay", "moyasar"]`.
2. **Pending Transaction Tracking:**
   - Before redirecting to `res.redirect_url`, save `res.transaction_id` in `sessionStorage` using a **flow-scoped key** (e.g., `pending_payment_txn:wallet_topup`, `pending_payment_txn:subscription`) so parallel tabs never collide.
3. **Verification & Polling (`PaymentVerificationPanel`):**
   - Call `POST .../payment/verify` once on return.
   - While `status` is `pending` or `processing`, poll `GET .../payment/status/{transactionId}` every `3s` (up to `20` attempts = 60s), then surface a manual **Refresh Status** button.
   - Clear the pending `sessionStorage` key only when a terminal status (`completed`, `failed`, `cancelled`, `refunded`) is reached.
   - On `completed`, invalidate wallet/profile/order queries and refresh server data. On `failed`/`cancelled`, keep the error visible until the user dismisses or clicks **Try Again** (do not auto-close error modals after 2 seconds).

---

## 3. Wallet & Withdrawals Pattern

- Display balance buckets clearly from backend values (`available_balance`, `held_balance`, `pending_withdrawal`).
- Validate withdrawal `amount <= available_balance` on the client (Zod), while still handling backend `400` refusals (e.g., single pending withdrawal rule) via `@/lib/toast` + query invalidation.
- If a deposit hold checks `has_sufficient_balance === false`, show the exact shortfall and a direct CTA to `/profile/wallet` to top up.
