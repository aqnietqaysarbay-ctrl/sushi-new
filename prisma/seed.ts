import "dotenv/config";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { prisma } from "../server/lib/prisma.js";

// What one product in data.json looks like
const productSchema = z.object({
  img: z.string(),
  name: z.string(),
  price: z.string(),
  portion: z.string(),
  taste: z.string(),
  spiciness: z.string(),
  ingredients: z.string(),
  weight: z.string(),
});

async function main() {
  const text = await readFile("data.json", "utf8");
  const result = z.array(productSchema).safeParse(JSON.parse(text));

  if (!result.success) {
    console.error("data.json is not valid:", result.error.issues);
    process.exitCode = 1;
    return;
  }

  const products = result.data;
  let index = 0;

  for (const product of products) {
    const id = "sushi-" + (index + 1);

    // "¥ 450" -> 450
    const price = Number(product.price.replace("¥", "").trim());

    const data = {
      img: product.img,
      name: product.name.trim(),
      price: price,
      portion: product.portion,
      taste: product.taste,
      spiciness: product.spiciness,
      ingredients: product.ingredients,
      weight: product.weight,
      sortOrder: index,
    };

    // upsert = update the product if it exists, create it if it does not
    // Stock is not in "update", so running the seed again keeps current stock
    await prisma.product.upsert({
      where: { id: id },
      update: data,
      create: { id: id, ...data },
    });

    index = index + 1;
  }

  console.log("Added " + products.length + " menu products to PostgreSQL.");
}

main()
  .catch((error) => {
    console.error("SEED ERROR:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
