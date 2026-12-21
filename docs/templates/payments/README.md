# Hosted Payment Gateways Starter Template

Copy and adapt these components into `features/payments/` when your project integrates hosted payment gateways (HyperPay, Moyasar, MyFatoorah, Tabby, Tamara, Stripe, etc.).

Key built-in improvements over ad-hoc implementations:
- **Dynamic brand requirement:** Checks `method.brands.length > 0` instead of hardcoding gateway names.
- **Flow-scoped pending transaction storage:** Pass a unique `flowKey` (e.g. `"wallet_topup"`, `"subscription"`, `"checkout"`) so parallel browser tabs never overwrite each other's pending transaction ID.
- **Verify + Poll safety:** Calls `POST .../payment/verify` once, polls `GET .../payment/status/{id}` every 3s (max 20 attempts) while `pending`/`processing`, and never shows financial success until `status === "completed"`.

See `docs/agent-rules/payments-and-wallet.md` for full rules.
