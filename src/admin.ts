import { apiUrl } from "./shared/api.js";
import {
  type SavedOrder,
  authHeaders,
  getElement,
  money,
  objectProperty,
  orderBodyHtml,
  orderDate,
  orderNumber,
  readOrderList,
  safe,
  statusLabel,
} from "./shared/pages.js";

interface ContactMessage {
  createdAt: string;
  name: string;
  email: string;
  message: string;
}

const adminStatus = getElement("#adminStatus");
const dashboard = getElement("#dashboard");
const adminList = getElement("#adminList");
const filters = getElement("#filters");

let orders: SavedOrder[] = [];
let messages: ContactMessage[] = [];
let filter = "all";

function readMessages(value: unknown) {
  if (!Array.isArray(value)) return null;

  const list: ContactMessage[] = [];
  for (const item of value) {
    const createdAt = objectProperty(item, "createdAt");
    const name = objectProperty(item, "name");
    const email = objectProperty(item, "email");
    const message = objectProperty(item, "message");
    if (typeof createdAt !== "string" || typeof name !== "string" ||
      typeof email !== "string" || typeof message !== "string") {
      return null;
    }
    list.push({ createdAt: createdAt, name: name, email: email, message: message });
  }
  return list;
}

////////// SHOW ORDERS OR MESSAGES
function render() {
  let newCount = 0;
  let preparingCount = 0;
  let doneCount = 0;
  let revenue = 0;
  for (const order of orders) {
    if (order.status === "new") newCount++;
    if (order.status === "preparing") preparingCount++;
    if (order.status === "done") doneCount++;
    revenue = revenue + order.total;
  }
  getElement("#statNew").textContent = String(newCount);
  getElement("#statPreparing").textContent = String(preparingCount);
  getElement("#statDone").textContent = String(doneCount);
  getElement("#statRevenue").textContent = money(revenue);
  getElement("#messageCount").textContent = "(" + messages.length + ")";

  for (const button of filters.querySelectorAll("button")) {
    button.classList.toggle("active", button.dataset.filter === filter);
  }

  if (filter === "messages") {
    if (messages.length === 0) {
      adminList.innerHTML = '<div class="empty">No messages yet.</div>';
      return;
    }

    let html = "";
    for (const item of messages) {
      const date = new Date(item.createdAt).toLocaleString("en-US");
      html += `
        <article class="message">
          <div class="message-head">
            <strong>${safe(item.name)} · <a href="mailto:${safe(item.email)}">${safe(item.email)}</a></strong>
            <small>${safe(date)}</small>
          </div>
          <p>${safe(item.message)}</p>
        </article>`;
    }
    adminList.innerHTML = html;
    return;
  }

  let html = "";
  for (const order of orders) {
    if (filter !== "all" && order.status !== filter) continue;

    let buttons = "";
    for (const status of ["new", "preparing", "done"]) {
      let active = "";
      if (order.status === status) active = "active";
      buttons += `<button class="${active}" type="button" data-id="${safe(order.id)}" data-status="${status}">${statusLabel(status)}</button>`;
    }

    let email = "";
    if (order.customerEmail) email = " · " + safe(order.customerEmail);

    html += `
      <article class="order status-${safe(order.status)}">
        <div class="order-head">
          <div>
            <h3>${orderNumber(order)} — ${safe(order.customerName)}</h3>
            <small>${orderDate(order)} · 📞 ${safe(order.customerPhone)}${email}</small>
          </div>
          <span class="badge ${safe(order.status)}">${statusLabel(order.status)}</span>
        </div>
        ${orderBodyHtml(order)}
        <div class="status-buttons">${buttons}</div>
      </article>`;
  }

  if (html === "") {
    html = '<div class="empty">No orders here.</div>';
  }
  adminList.innerHTML = html;
}

////////// LOAD EVERYTHING
async function load() {
  if (!localStorage.getItem("sushi-token")) {
    adminStatus.innerHTML = 'Sign in first. <a href="account.html">Go to sign in →</a>';
    return;
  }

  try {
    const ordersResponse = await fetch(apiUrl("/api/admin/orders"), { headers: authHeaders() });

    // 401 = not signed in, 403 = signed in but not an admin
    if (ordersResponse.status === 401 || ordersResponse.status === 403) {
      adminStatus.innerHTML = 'Only admins can open this page. <a href="account.html">Go to your account →</a>';
      dashboard.classList.add("hidden");
      return;
    }
    if (!ordersResponse.ok) throw new Error("Could not load orders");

    const messagesResponse = await fetch(apiUrl("/api/admin/messages"), { headers: authHeaders() });
    if (!messagesResponse.ok) throw new Error("Could not load messages");

    const orderList = readOrderList(await ordersResponse.json());
    const messageList = readMessages(await messagesResponse.json());
    if (!orderList || !messageList) throw new Error("Server data was not valid");

    orders = orderList;
    messages = messageList;
    adminStatus.textContent = "";
    dashboard.classList.remove("hidden");
    getElement("#updatedAt").textContent = "Updated at " + new Date().toLocaleTimeString("en-US");
    render();
  } catch (error) {
    console.error(error);
    adminStatus.textContent = "Could not load the dashboard. Try again.";
  }
}

filters.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const button = target.closest("button");
  if (!button || !button.dataset.filter) return;
  filter = button.dataset.filter;
  render();
});

////////// CHANGE ORDER STATUS
adminList.addEventListener("click", async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLButtonElement) || !target.dataset.id || !target.dataset.status) return;

  target.disabled = true;
  const response = await fetch(apiUrl("/api/admin/orders/" + encodeURIComponent(target.dataset.id) + "/status"), {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify({ status: target.dataset.status }),
  });

  if (!response.ok) {
    target.disabled = false;
    adminStatus.textContent = "Could not change the status. Try again.";
    return;
  }

  for (const order of orders) {
    if (order.id === target.dataset.id) {
      order.status = target.dataset.status;
    }
  }
  render();
});

getElement("#refreshBtn").addEventListener("click", () => void load());

void load();
