# MODERA storefront

MODERA is a React storefront backed by the Node API in `../Backend`. Product prices and available stock are loaded from the API; checkout totals and payment status are calculated and verified server-side.

## Run locally

1. Start PostgreSQL and create a database named `modera`.
2. Configure `Backend/.env` from `Backend/.env.example`, including `DATABASE_URL`, shipping rates, and the admin key.
3. In a terminal, start the API:

   ```powershell
   cd Backend
   npm install
   npm run dev
   ```

4. In another terminal, start the storefront:

   ```powershell
   cd Frontend
   npm install
   npm run dev
   ```

Vite proxies `/api` requests to `http://127.0.0.1:4000`. For a separate production API host, set `VITE_API_BASE_URL` to its `/api` URL when building the frontend.

The backend seeds the four existing products on first start with zero available stock. Update available inventory through the protected admin stock endpoint in `Backend/README.md` before accepting orders.
If the frontend shows the development preview banner, start the API and reload the page to switch to live catalog data.

## Validate

From `Frontend`, run `npm run lint` and `npm run build`.
From `Backend`, run `npm test` and `npm audit --omit=dev`.

Live sales require configured M-Pesa and Flutterwave accounts, public HTTPS webhooks, shipping rates, confirmed inventory, and store policies. See `../Backend/README.md`.
