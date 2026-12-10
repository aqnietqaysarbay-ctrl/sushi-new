import "dotenv/config";
import express from "express";
import cors from "cors";
import { z } from "zod";
import { prisma } from "./lib/prisma.js";

const app = express();

let port = 3000;
if (process.env.PORT) {
  port = Number(process.env.PORT);
}

app.use(cors());
app.use(express.json());

// The website files are in the project folder, so we serve that folder.
// These folders and files are private, so we answer 404 for them.
const privatePaths = [
  "/data",
  "/server",
  "/prisma",
  "/generated",
  "/dist",
  "/src",
  "/node_modules",
  "/data.json",
  "/package.json",
  "/package-lock.json",
  "/tsconfig.server.json",
  "/prisma7.config.ts",
];

for (const path of privatePaths) {
  app.use(path, (req, res) => {
    res.status(404).json({ error: "Not found" });
  });
}

app.use(express.static(process.cwd()));

////////// VALIDATION SCHEMAS

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string("Product not found"),
        quantity: z
          .number()
          .int()
          .min(1, "Choose a valid quantity")
          .max(20, "You can order up to 20 of each item"),
      }),
    )
    .min(1, "Your bag is empty"),
  sauce: z.enum(["soy", "spicy", "eel"], "Choose a sauce"),
  extras: z.array(z.enum(["cola", "miso_soup"], "Choose valid extras")),
  fulfillment: z.enum(
    ["delivery", "pickup", "dine_in"],
    "Choose how you want your order",
  ),
  deliverySpeed: z.enum(["standard", "express"], "Choose a delivery speed"),
  orderTiming: z.enum(["asap", "scheduled"], "Choose when you want your order"),
  scheduledAt: z.string().optional(),
  customerName: z
    .string("Enter your name")
    .trim()
    .min(2, "Enter your name")
    .max(100, "Name is too long"),
  customerPhone: z
    .string("Enter your phone number")
    .trim()
    .min(7, "Enter your phone number")
    .max(24, "Phone number is too long"),
  customerEmail: z.string().trim().max(254, "Email is too long").optional(),
  address: z.string().trim().max(300, "Address is too long").optional(),
  tableNumber: z.string().trim().max(10, "Table number is too long").optional(),
  paymentMethod: z.enum(
    ["cash", "card_on_delivery", "at_counter"],
    "Choose a payment method",
  ),
  notes: z.string().trim().max(500, "Notes are too long").optional(),
  cutlery: z.boolean("Choose if you need cutlery"),
});

const contactSchema = z.object({
  name: z
    .string("Enter your name")
    .trim()
    .min(2, "Enter your name")
    .max(100, "Name is too long"),
  email: z.email("Enter a valid email").max(254, "Email is too long"),
  message: z
    .string("Write a message")
    .trim()
    .min(10, "Write a message")
    .max(1500, "Message is too long"),
});

////////// GET PRODUCTS
app.get("/api/products", async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      where: { stock: { gt: 0 } },
      orderBy: { sortOrder: "asc" },
    });

    res.status(200).json(products);
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);
    res.status(500).json({
      error: "Could not load products",
    });
  }
});

////////// CREATE ORDER
app.post("/api/orders", async (req, res) => {
  try {
    const result = orderSchema.safeParse(req.body);

    if (!result.success) {
      let message = "Check your order details";
      const firstIssue = result.error.issues[0];
      if (firstIssue) {
        message = firstIssue.message;
      }

      return res.status(400).json({
        error: message,
        errors: result.error.issues,
      });
    }

    const body = result.data;

    // Rules that depend on more than one field
    let address: string | null = null;
    if (body.address) {
      address = body.address;
    }

    let tableNumber: string | null = null;
    if (body.tableNumber) {
      tableNumber = body.tableNumber;
    }

    if (body.fulfillment === "delivery") {
      if (!address || address.length < 5) {
        return res.status(400).json({ error: "Enter your delivery address" });
      }
    }
    if (body.fulfillment === "dine_in" && !tableNumber) {
      return res.status(400).json({ error: "Enter your table number" });
    }
    if (
      body.fulfillment === "delivery" &&
      body.paymentMethod === "at_counter"
    ) {
      return res.status(400).json({ error: "Choose cash or card on delivery" });
    }
    if (
      body.fulfillment !== "delivery" &&
      body.paymentMethod === "card_on_delivery"
    ) {
      return res
        .status(400)
        .json({ error: "Card to courier is only for delivery" });
    }

    let customerEmail: string | null = null;
    if (body.customerEmail) {
      if (!body.customerEmail.includes("@")) {
        return res.status(400).json({ error: "Enter a valid email" });
      }
      customerEmail = body.customerEmail;
    }

    let scheduledAt: Date | null = null;
    if (body.orderTiming === "scheduled") {
      if (!body.scheduledAt) {
        return res.status(400).json({ error: "Choose a time for your order" });
      }

      scheduledAt = new Date(body.scheduledAt);

      if (isNaN(scheduledAt.getTime())) {
        return res.status(400).json({ error: "Choose a valid time" });
      }
      if (scheduledAt.getTime() < Date.now()) {
        return res.status(400).json({ error: "Choose a time in the future" });
      }
    }

    // Prices always come from the database, never from the frontend
    let itemsTotal = 0;
    const orderItems: { productId: string; quantity: number; price: number }[] =
      [];

    for (const item of body.items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        return res.status(400).json({ error: "Product not found" });
      }
      if (item.quantity > product.stock) {
        return res
          .status(400)
          .json({ error: "Not enough " + product.name + " in stock" });
      }

      itemsTotal = itemsTotal + product.price * item.quantity;

      orderItems.push({
        productId: product.id,
        quantity: item.quantity,
        price: product.price,
      });
    }

    for (const extra of body.extras) {
      if (extra === "cola") {
        itemsTotal = itemsTotal + 200;
      }
      if (extra === "miso_soup") {
        itemsTotal = itemsTotal + 180;
      }
    }

    let deliveryFee = 0;
    if (body.fulfillment === "delivery") {
      if (body.deliverySpeed === "express") {
        deliveryFee = 900;
      } else {
        deliveryFee = 500;
      }
    }

    let notes: string | null = null;
    if (body.notes) {
      notes = body.notes;
    }

    // A transaction: everything inside succeeds together or nothing is saved
    const order = await prisma.$transaction(async (tx) => {
      for (const item of orderItems) {
        // Only reduce stock if there is still enough of it
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (updated.count === 0) {
          throw new Error("OUT_OF_STOCK");
        }
      }

      const newOrder = await tx.order.create({
        data: {
          customerName: body.customerName,
          customerPhone: body.customerPhone,
          customerEmail: customerEmail,
          address: address,
          tableNumber: tableNumber,
          sauce: body.sauce,
          extras: body.extras,
          fulfillment: body.fulfillment,
          deliverySpeed: body.deliverySpeed,
          orderTiming: body.orderTiming,
          scheduledAt: scheduledAt,
          paymentMethod: body.paymentMethod,
          notes: notes,
          cutlery: body.cutlery,
          itemsTotal: itemsTotal,
          deliveryFee: deliveryFee,
          total: itemsTotal + deliveryFee,
          items: {
            create: orderItems,
          },
        },
      });

      return newOrder;
    });

    res.status(201).json({
      id: order.id,
      total: order.total,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "OUT_OF_STOCK") {
      return res.status(400).json({
        error: "Not enough sushi in stock",
      });
    }

    console.error("CREATE ORDER ERROR:", error);
    res.status(500).json({
      error: "Could not place your order",
    });
  }
});

////////// SAVE CONTACT MESSAGE
app.post("/api/contact", async (req, res) => {
  try {
    const result = contactSchema.safeParse(req.body);

    if (!result.success) {
      let message = "Check your message";
      const firstIssue = result.error.issues[0];
      if (firstIssue) {
        message = firstIssue.message;
      }

      return res.status(400).json({
        error: message,
        errors: result.error.issues,
      });
    }

    const message = await prisma.contactInquiry.create({
      data: result.data,
    });

    res.status(201).json({
      id: message.id,
    });
  } catch (error) {
    console.error("CONTACT ERROR:", error);
    res.status(500).json({
      error: "Could not save your message",
    });
  }
});

app.listen(port, () => {
  console.log("Server running at http://localhost:" + port);
});
