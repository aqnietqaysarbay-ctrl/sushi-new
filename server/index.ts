import "dotenv/config";
import express from "express";
import cors from "cors";
import { prisma, pool } from "./lib/prisma.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.use(cors());
app.use(express.json());
app.use("/data", (_req, res) => res.sendStatus(404));
app.use(express.static(process.cwd()));

//////// get products
app.get("/api/products", async (_req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM "Product" WHERE stock > 0 ORDER BY "sortOrder"',
    );

    res.json(result.rows);
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);
    res.status(500).json({ error: "Could not load products" });
  }
});

////// create order
app.post("/api/orders", async (req, res) => {
  try {
    const body = req.body;

    if (!body.items || body.items.length === 0) {
      return res.status(400).json({ error: "Your bag is empty" });
    }
    if (!body.customerName || body.customerName.trim().length < 2) {
      return res.status(400).json({ error: "Enter your name" });
    }
    if (body.fulfillment === "delivery" && (!body.address || body.address.trim().length < 5)) {
      return res.status(400).json({ error: "Enter your delivery address" });
    }
    if (body.fulfillment === "dine_in" && !body.tableNumber) {
      return res.status(400).json({ error: "Enter your table number" });
    }
    if (!body.fulfillment || !["delivery", "pickup", "dine_in"].includes(body.fulfillment)) {
      return res.status(400).json({ error: "Choose how you want your order" });
    }
    if (!body.sauce || !["soy", "spicy", "eel"].includes(body.sauce)) {
      return res.status(400).json({ error: "Choose a sauce" });
    }
    if (!body.paymentMethod) {
      return res.status(400).json({ error: "Choose a payment method" });
    }
    if (body.fulfillment === "delivery" && body.paymentMethod === "at_counter") {
      return res.status(400).json({ error: "Choose cash or card on delivery" });
    }

    const extras = body.extras || [];
    let itemsTotal = 0;
    const orderItems = [];

    for (const item of body.items) {
      const product = await prisma.product.findUnique({
        where: { id: item.productId },
      });

      if (!product) {
        return res.status(400).json({ error: "Product not found" });
      }
      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return res.status(400).json({ error: "Choose a valid quantity" });
      }
      if (item.quantity > product.stock) {
        return res.status(400).json({ error: "Not enough sushi in stock" });
      }

      itemsTotal = itemsTotal + product.price * item.quantity;
      orderItems.push({
        productId: product.id,
        quantity: item.quantity,
        price: product.price,
      });
    }

    for (const extra of extras) {
      if (extra === "cola") {
        itemsTotal = itemsTotal + 200;
      }
      if (extra === "miso_soup") {
        itemsTotal = itemsTotal + 180;
      }
    }

    let deliveryFee = 0;
    if (body.fulfillment === "delivery") {
      deliveryFee = body.deliverySpeed === "express" ? 900 : 500;
    }

    let scheduledAt: Date | undefined;
    if (body.orderTiming === "scheduled" && body.scheduledAt) {
      scheduledAt = new Date(body.scheduledAt);
    }

    const order = await prisma.order.create({
      data: {
        customerName: body.customerName.trim(),
        customerPhone: body.customerPhone.trim(),
        customerEmail: body.customerEmail || null,
        address: body.address || null,
        tableNumber: body.tableNumber || null,
        sauce: body.sauce,
        extras,
        fulfillment: body.fulfillment,
        deliverySpeed: body.deliverySpeed || "standard",
        orderTiming: body.orderTiming || "asap",
        scheduledAt,
        paymentMethod: body.paymentMethod,
        notes: body.notes || null,
        cutlery: body.cutlery ?? true,
        itemsTotal,
        deliveryFee,
        total: itemsTotal + deliveryFee,
      },
    });

    for (const item of orderItems) {
      await prisma.orderItem.create({
        data: {
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          price: item.price,
        },
      });

      await pool.query(
        'UPDATE "Product" SET stock = stock - $1 WHERE id = $2',
        [item.quantity, item.productId],
      );
    }

    res.status(201).json({ id: order.id, total: order.total });
  } catch (error) {
    console.error("CREATE ORDER ERROR:", error);
    res.status(500).json({ error: "Could not place your order" });
  }
});

////// save contact message
app.post("/api/contact", async (req, res) => {
  try {
    const body = req.body;

    if (!body.name || body.name.trim().length < 2) {
      return res.status(400).json({ error: "Enter your name" });
    }
    if (!body.email || !body.email.includes("@")) {
      return res.status(400).json({ error: "Enter a valid email" });
    }
    if (!body.message || body.message.trim().length < 10) {
      return res.status(400).json({ error: "Write a message" });
    }

    const message = await prisma.contactInquiry.create({
      data: {
        name: body.name.trim(),
        email: body.email.trim(),
        message: body.message.trim(),
      },
    });

    res.status(201).json({ id: message.id });
  } catch (error) {
    console.error("CONTACT ERROR:", error);
    res.status(500).json({ error: "Could not save your message" });
  }
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
