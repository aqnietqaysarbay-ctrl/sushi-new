# Sushi Art

## Start the project

Run `npm install`, then `npm run dev`. The first run creates a local PostgreSQL database, applies the Prisma tables, loads the nine menu items, and starts the site.

Open http://localhost:3000. To use another port, set `PORT` in `.env` (for example `PORT=3100`).

## Database

- `npm run db:studio` opens the database viewer.
- `npm run db:stop` stops the local PostgreSQL server.
- Local database files are in `.pgdata/`; the connection string is in `.env`.

## API routes

- `GET /api/products` loads menu products and available stock.
- `POST /api/orders` checks the order with Zod, calculates the total from database prices, and saves the order and reduces stock in one transaction.
- `POST /api/contact` checks the message with Zod and saves it.
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me` customer accounts (bcrypt + JWT). New accounts are always `customer`.
- `GET /api/my-orders` the signed-in customer's orders. Orders placed while signed in are linked to the account; guests can still order.
- `GET /api/admin/orders`, `PUT /api/admin/orders/:id/status`, `GET /api/admin/messages` admin only. The role is checked in the database on every request.

## Pages

- `index.html` the shop
- `account.html` sign in / create account and order history
- `admin.html` kitchen dashboard (admins only)

## Make an admin

Register on the website first, then run:

```bash
npm run make-admin -- you@example.com
```

`.env` needs `DATABASE_URL` and `JWT_SECRET`.

Errors come back as `{ "error": "message" }` with status 400 (bad input) or 500 (server problem).
