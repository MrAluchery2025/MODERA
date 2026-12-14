# MODERA Store API

The API is the source of truth for product prices, stock, order totals, and payment status. It uses PostgreSQL, reserves inventory while checkout is pending, and delegates payment entry to M-Pesa or Flutterwave hosted checkout.

## Local setup

1. Create a PostgreSQL database named `modera`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL`, shipping rates, and a long random `ADMIN_API_KEY`.
3. Configure provider credentials only in `Backend/.env`; never put them in the frontend or commit them.
4. Start the API:

   ```powershell
   cd Backend
   npm install
   npm run dev
   ```

5. In another terminal, start the frontend:

   ```powershell
   cd Frontend
   npm run dev
   ```

On startup, the API creates its tables and inserts the initial catalog if products do not already exist. Stock starts at zero to avoid selling inventory that has not been confirmed.

## Configuration

`KENYA_SHIPPING_FEE_KES` and `INTERNATIONAL_SHIPPING_FEE_KES` must both be set before checkout is enabled. Values are whole KSh amounts. The current catalog prices are used as KSh amounts and are re-read from PostgreSQL when an order is created.
Set `SUPPORT_EMAIL` to the real customer-support address shown on the contact page.

For M-Pesa, configure the Daraja consumer key/secret, shortcode, passkey, transaction type, and `MPESA_ENV`. Set `PUBLIC_API_URL` to the public HTTPS API origin; Daraja callback URLs are generated under `/api/webhooks/mpesa/`.

For Flutterwave, configure `FLW_SECRET_KEY` and the webhook secret hash as `FLW_WEBHOOK_HASH`. Configure the provider webhook to call `POST /api/webhooks/flutterwave`. The API verifies the webhook and then verifies the transaction with Flutterwave before marking an order paid.

Production requires HTTPS URLs, production Daraja credentials, a persistent PostgreSQL service, and a deployed callback endpoint. Test credentials and sandbox mode must not be used for live orders.

## Inventory

Set stock through the protected endpoint after setting `ADMIN_API_KEY`:

```text
PUT /api/admin/products/{productId}/stock
Authorization: Bearer <ADMIN_API_KEY>
Content-Type: application/json

{"stockQuantity": 12}
```

The public API never accepts client-supplied prices or stock. Checkout locks product rows, checks available stock, and computes the final KSh total on the server. Unpaid reservations expire after 15 minutes; a late payment is marked `paid_review` rather than silently treated as a fulfillable order.

## Production checklist

- Set real shipping rates and inventory before opening checkout.
- Confirm catalog prices, product availability, delivery coverage, tax treatment, returns/refunds, and store contact details.
- Use a public HTTPS deployment and configure exact frontend/API origins.
- Set up provider webhook URLs and verify a sandbox order for each payment method before going live.
- Configure email/order notifications and a backup/retention policy for customer order records before accepting production orders.

Provider accounts, production credentials, public callback URLs, shipping rates, and business policies are required before the store can safely accept live payments.
