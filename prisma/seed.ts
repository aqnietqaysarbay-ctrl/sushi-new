import "dotenv/config";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { prisma } from "../server/lib/prisma.js";

async function main(): Promise<void> {
  const products = JSON.parse(await readFile(resolve("data.json"), "utf8")) as Array<{
    img: string;
    name: string;
    price: string | number;
    portion: string;
    taste: string;
    spiciness: string;
    ingredients: string;
    weight: string;
  }>;

  for (const [index, product] of products.entries()) {
    const id = `sushi-${index + 1}`;
    const price = typeof product.price === "number" ? product.price : Number(product.price.replace(/[^\d.]/g, ""));
    await prisma.product.upsert({
      where: { id },
      update: {
        img: product.img,
        name: product.name.trim(),
        price,
        portion: product.portion,
        taste: product.taste,
        spiciness: product.spiciness,
        ingredients: product.ingredients,
        weight: product.weight,
        sortOrder: index,
      },
      create: {
        id,
        img: product.img,
        name: product.name.trim(),
        price,
        portion: product.portion,
        taste: product.taste,
        spiciness: product.spiciness,
        ingredients: product.ingredients,
        weight: product.weight,
        sortOrder: index,
      },
    });
  }

  console.log(`Added ${products.length} menu products to PostgreSQL.`);
}

main()
  .catch((error) => {
    console.error("SEED ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
