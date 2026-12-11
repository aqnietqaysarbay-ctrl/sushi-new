// Helpers used by account.ts and admin.ts

export interface OrderLine {
  quantity: number;
  price: number;
  name: string;
  img: string;
}

export interface SavedOrder {
  id: string;
  createdAt: string;
  status: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  fulfillment: string;
  address: string | null;
  tableNumber: string | null;
  paymentMethod: string;
  notes: string | null;
  itemsTotal: number;
  deliveryFee: number;
  total: number;
  lines: OrderLine[];
}

// Reads one property from data that came from the server
export function objectProperty(value: unknown, key: string) {
  if (value === null || typeof value !== "object") return undefined;
  return Reflect.get(value, key);
}

function textOrNull(value: unknown) {
  if (typeof value === "string") return value;
  return null;
}

// Checks one order from the server and turns it into a SavedOrder.
// Returns null if something is missing.
export function readOrder(value: unknown) {
  const id = objectProperty(value, "id");
  const createdAt = objectProperty(value, "createdAt");
  const status = objectProperty(value, "status");
  const customerName = objectProperty(value, "customerName");
  const customerPhone = objectProperty(value, "customerPhone");
  const fulfillment = objectProperty(value, "fulfillment");
  const paymentMethod = objectProperty(value, "paymentMethod");
  const itemsTotal = objectProperty(value, "itemsTotal");
  const deliveryFee = objectProperty(value, "deliveryFee");
  const total = objectProperty(value, "total");
  const items = objectProperty(value, "items");

  if (typeof id !== "string" || typeof createdAt !== "string" || typeof status !== "string") return null;
  if (typeof customerName !== "string" || typeof customerPhone !== "string") return null;
  if (typeof fulfillment !== "string" || typeof paymentMethod !== "string") return null;
  if (typeof itemsTotal !== "number" || typeof deliveryFee !== "number" || typeof total !== "number") return null;
  if (!Array.isArray(items)) return null;

  const lines: OrderLine[] = [];
  for (const item of items) {
    const quantity = objectProperty(item, "quantity");
    const price = objectProperty(item, "price");
    const product = objectProperty(item, "product");
    const name = objectProperty(product, "name");
    const img = objectProperty(product, "img");
    if (typeof quantity !== "number" || typeof price !== "number") return null;
    if (typeof name !== "string" || typeof img !== "string") return null;
    lines.push({ quantity: quantity, price: price, name: name, img: img });
  }

  const order: SavedOrder = {
    id: id,
    createdAt: createdAt,
    status: status,
    customerName: customerName,
    customerPhone: customerPhone,
    customerEmail: textOrNull(objectProperty(value, "customerEmail")),
    fulfillment: fulfillment,
    address: textOrNull(objectProperty(value, "address")),
    tableNumber: textOrNull(objectProperty(value, "tableNumber")),
    paymentMethod: paymentMethod,
    notes: textOrNull(objectProperty(value, "notes")),
    itemsTotal: itemsTotal,
    deliveryFee: deliveryFee,
    total: total,
    lines: lines,
  };
  return order;
}

export function readOrderList(value: unknown) {
  if (!Array.isArray(value)) return null;

  const orders: SavedOrder[] = [];
  for (const item of value) {
    const order = readOrder(item);
    if (!order) return null;
    orders.push(order);
  }
  return orders;
}

export function money(amount: number) {
  return "¥ " + amount.toLocaleString("en-US");
}

export function safe(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function getElement(selector: string) {
  const element = document.querySelector(selector);
  if (!(element instanceof HTMLElement)) throw new Error("Page element not found: " + selector);
  return element;
}

export function authHeaders() {
  return {
    "content-type": "application/json",
    Authorization: "Bearer " + (localStorage.getItem("sushi-token") ?? ""),
  };
}

export function orderNumber(order: SavedOrder) {
  return "#" + order.id.slice(0, 8).toUpperCase();
}

export function orderDate(order: SavedOrder) {
  return new Date(order.createdAt).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function statusLabel(status: string) {
  if (status === "preparing") return "👨‍🍳 Preparing";
  if (status === "done") return "✓ Done";
  return "● New";
}

export function fulfillmentLabel(order: SavedOrder) {
  if (order.fulfillment === "delivery") return "🛵 Delivery to " + (order.address ?? "");
  if (order.fulfillment === "dine_in") return "🍽 Table " + (order.tableNumber ?? "");
  return "🥡 Pickup";
}

// The list of rolls and the price details, used on both pages
export function orderBodyHtml(order: SavedOrder) {
  let items = "";
  for (const line of order.lines) {
    items += `<li><img src="${safe(line.img)}" alt=""><span>${safe(line.name)}</span>×${line.quantity} <b>${money(line.price * line.quantity)}</b></li>`;
  }

  let notes = "";
  if (order.notes) {
    notes = `<div><span>Notes</span>${safe(order.notes)}</div>`;
  }

  return `
    <div class="order-body">
      <ul class="items">${items}</ul>
      <div class="details">
        <div><span>How</span>${safe(fulfillmentLabel(order))}</div>
        <div><span>Payment</span>${safe(order.paymentMethod.replaceAll("_", " "))}</div>
        ${notes}
        <div><span>Rolls + extras</span>${money(order.itemsTotal)}</div>
        <div><span>Delivery</span>${money(order.deliveryFee)}</div>
        <div class="total"><span>Total</span><b>${money(order.total)}</b></div>
      </div>
    </div>`;
}
