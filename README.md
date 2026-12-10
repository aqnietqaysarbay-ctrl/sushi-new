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

Errors come back as `{ "error": "message" }` with status 400 (bad input) or 500 (server problem).
