# Papeca POS

Papeca POS is a multi-tenant point-of-sale and bookkeeping app for food businesses.
Each tenant owns its users, menu, ingredients, purchases, orders, stock movements,
and accounting entries. Server actions derive the tenant from the authenticated
session and scope every business-data query to that tenant.

## Run locally

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to a MySQL database and
   `AUTH_SECRET` to a random secret.
2. Install dependencies with `npm install`.
3. Create/update the database with `npm run db:push`.
4. Start the app using `npm run dev`.

The first user registers a business and becomes its owner. The owner can create
manager and cashier accounts from **Pengguna**.
