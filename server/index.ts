import "dotenv/config";
import express, { type Request } from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./lib/prisma.js";

let jwtSecret = "";
if (process.env.JWT_SECRET) {
  jwtSecret = process.env.JWT_SECRET;
} else {
  throw new Error("JWT_SECRET is missing in .env");
}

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

const registerSchema = z.object({
  name: z
    .string("Enter your name")
    .trim()
    .min(2, "Enter your name")
    .max(100, "Name is too long"),
  email: z.email("Enter a valid email").max(254, "Email is too long"),
  password: z
    .string("Enter a password")
    .min(8, "Password must be 8–72 characters")
    .max(72, "Password must be 8–72 characters"),
});

const loginSchema = z.object({
  email: z.string("Enter your email").trim().min(1, "Enter your email"),
  password: z.string("Enter your password").min(1, "Enter your password"),
});

const statusSchema = z.object({
  status: z.enum(["new", "preparing", "done"], "Status must be new, preparing or done"),
});

const tokenSchema = z.object({
  userId: z.number(),
});

////////// CHECK TOKEN
// Returns the customer id from the "Authorization: Bearer ..." header, or null
function getUserId(req: Request) {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return null;
  }

  const token = header.replace("Bearer ", "");

  try {
    const payload = jwt.verify(token, jwtSecret);
    const result = tokenSchema.safeParse(payload);

    if (!result.success) {
      return null;
    }

    return result.data.userId;
  } catch (error) {
    return null;
  }
}

////////// REGISTER
app.post("/auth/register", async (req, res) => {
  try {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
      let message = "Check your details";
      const firstIssue = result.error.issues[0];
      if (firstIssue) {
        message = firstIssue.message;
      }

      return res.status(400).json({
        error: message,
        errors: result.error.issues,
      });
    }

    const email = result.data.email.toLowerCase();

    const existing = await prisma.customer.findUnique({
      where: { email: email },
    });

    if (existing) {
      return res.status(400).json({
        error: "This email is already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(result.data.password, 10);

    // role is never taken from the request, new accounts are always "customer"
    const customer = await prisma.customer.create({
      data: {
        name: result.data.name,
        email: email,
        password: hashedPassword,
      },
    });

    res.status(201).json({
      user: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
      },
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);
    res.status(500).json({
      error: "Could not create your account",
    });
  }
});

////////// LOGIN
app.post("/auth/login", async (req, res) => {
  try {
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
      let message = "Check your details";
      const firstIssue = result.error.issues[0];
      if (firstIssue) {
        message = firstIssue.message;
      }

      return res.status(400).json({
        error: message,
        errors: result.error.issues,
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { email: result.data.email.toLowerCase() },
    });

    if (!customer) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const passwordMatches = await bcrypt.compare(result.data.password, customer.password);

    if (!passwordMatches) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const token = jwt.sign({ userId: customer.id }, jwtSecret, {
      expiresIn: "7d",
    });

    res.status(200).json({
      token: token,
      user: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        role: customer.role,
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);
    res.status(500).json({
      error: "Could not sign you in",
    });
  }
});

////////// GET CURRENT USER
app.get("/auth/me", async (req, res) => {
  try {
    const userID = getUserId(req);

    if (!userID) {
      return res.status(401).json({
        error: "Sign in to use your account",
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: userID },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!customer) {
      return res.status(404).json({
        error: "Account not found",
      });
    }

    res.status(200).json({ user: customer });
  } catch (error) {
    console.error("ME ERROR:", error);
    res.status(500).json({
      error: "Could not load your account",
    });
  }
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

    // If the customer is signed in, the order is saved to their account.
    // Without a token it is a guest order.
    let customerId: number | null = null;
    const userID = getUserId(req);
    if (userID) {
      const customer = await prisma.customer.findUnique({
        where: { id: userID },
      });
      if (customer) {
        customerId = customer.id;
      }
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
          customerId: customerId,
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

////////// MY ORDERS
app.get("/api/my-orders", async (req, res) => {
  try {
    const userID = getUserId(req);

    if (!userID) {
      return res.status(401).json({
        error: "Sign in to see your orders",
      });
    }

    const orders = await prisma.order.findMany({
      where: { customerId: userID },
      include: {
        items: {
          include: { product: { select: { name: true, img: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json(orders);
  } catch (error) {
    console.error("MY ORDERS ERROR:", error);
    res.status(500).json({
      error: "Could not load your orders",
    });
  }
});

////////// CHECK ADMIN
// The role is read from the database every time, never from the token or the frontend
async function isAdmin(userID: number | null) {
  if (!userID) {
    return false;
  }

  const customer = await prisma.customer.findUnique({
    where: { id: userID },
  });

  if (!customer || customer.role !== "admin") {
    return false;
  }

  return true;
}

////////// ADMIN: ALL ORDERS
app.get("/api/admin/orders", async (req, res) => {
  try {
    const userID = getUserId(req);

    if (!userID) {
      return res.status(401).json({
        error: "Sign in first",
      });
    }

    if (!(await isAdmin(userID))) {
      return res.status(403).json({
        error: "Only admins can see this page",
      });
    }

    const orders = await prisma.order.findMany({
      include: {
        items: {
          include: { product: { select: { name: true, img: true } } },
        },
        customer: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json(orders);
  } catch (error) {
    console.error("ADMIN ORDERS ERROR:", error);
    res.status(500).json({
      error: "Could not load orders",
    });
  }
});

////////// ADMIN: CHANGE ORDER STATUS
app.put("/api/admin/orders/:id/status", async (req, res) => {
  try {
    const userID = getUserId(req);

    if (!userID) {
      return res.status(401).json({
        error: "Sign in first",
      });
    }

    if (!(await isAdmin(userID))) {
      return res.status(403).json({
        error: "Only admins can change orders",
      });
    }

    const result = statusSchema.safeParse(req.body);

    if (!result.success) {
      let message = "Check your details";
      const firstIssue = result.error.issues[0];
      if (firstIssue) {
        message = firstIssue.message;
      }

      return res.status(400).json({
        error: message,
        errors: result.error.issues,
      });
    }

    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
    });

    if (!order) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: result.data.status },
    });

    res.status(200).json({
      id: updated.id,
      status: updated.status,
    });
  } catch (error) {
    console.error("ORDER STATUS ERROR:", error);
    res.status(500).json({
      error: "Could not change the order status",
    });
  }
});

////////// ADMIN: CONTACT MESSAGES
app.get("/api/admin/messages", async (req, res) => {
  try {
    const userID = getUserId(req);

    if (!userID) {
      return res.status(401).json({
        error: "Sign in first",
      });
    }

    if (!(await isAdmin(userID))) {
      return res.status(403).json({
        error: "Only admins can see messages",
      });
    }

    const messages = await prisma.contactInquiry.findMany({
      orderBy: { createdAt: "desc" },
    });

    res.status(200).json(messages);
  } catch (error) {
    console.error("ADMIN MESSAGES ERROR:", error);
    res.status(500).json({
      error: "Could not load messages",
    });
  }
});

app.listen(port, () => {
  console.log("Server running at http://localhost:" + port);
});
