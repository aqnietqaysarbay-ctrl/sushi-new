import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Run npm run db:setup first.");
}

// The PostgreSQL schema (a "folder" for tables) comes from the end of DATABASE_URL,
// for example ...?schema=sushi. On Render sushi shares one database with BookVerse,
// so its tables live in the "sushi" schema and BookVerse keeps "public".
let schema = "public";
const schemaFromUrl = new URL(process.env.DATABASE_URL).searchParams.get("schema");
if (schemaFromUrl) {
  schema = schemaFromUrl;
}

// Prisma 7 talks to PostgreSQL through this adapter
const adapter = new PrismaPg(
  { connectionString: process.env.DATABASE_URL },
  { schema: schema },
);

export const prisma = new PrismaClient({ adapter });
