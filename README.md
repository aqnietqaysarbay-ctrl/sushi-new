# Sushi Art

## Start the project

Run `npm install`, then `npm run dev`. The first run creates a local PostgreSQL database, applies the Prisma tables, loads the nine menu items, and starts the site.

Open the localhost URL printed in the terminal. If port 3000 is busy, the server prints the next available port.

## Database

- `npm run db:studio` opens the database viewer.
- `npm run db:stop` stops the local PostgreSQL server.
- Local database files are in `.pgdata/`; the connection string is in `.env`.

## API routes

- `GET /api/products` loads menu products and available stock.
- `POST /api/orders` saves an order and reduces product stock.
- `POST /api/contact` saves a contact message.
