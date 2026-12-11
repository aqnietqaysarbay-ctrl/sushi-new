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

const authBox = getElement("#authBox");
const authForm = getElement("#authForm");
const authTitle = getElement("#authTitle");
const authStatus = getElement("#authStatus");
const authSubmit = getElement("#authSubmit");
const nameField = getElement("#nameField");
const ordersPage = getElement("#ordersPage");
const ordersList = getElement("#ordersList");
const ordersStatus = getElement("#ordersStatus");
const signOutButton = getElement("#signOutBtn");
const adminLink = getElement("#adminLink");

let mode = "login";

////////// SIGN IN / CREATE ACCOUNT TABS
function setMode(newMode: string) {
  mode = newMode;
  const tabs = document.querySelectorAll(".tabs button");
  for (const tab of tabs) {
    if (tab instanceof HTMLButtonElement) {
      tab.classList.toggle("active", tab.dataset.mode === mode);
    }
  }

  const nameInput = nameField.querySelector("input");
  if (mode === "register") {
    authTitle.textContent = "Join us";
    authSubmit.textContent = "Create account";
    nameField.classList.remove("hidden");
    if (nameInput) nameInput.required = true;
  } else {
    authTitle.textContent = "Welcome back";
    authSubmit.textContent = "Sign in";
    nameField.classList.add("hidden");
    if (nameInput) nameInput.required = false;
  }
  authStatus.textContent = "";
  authStatus.classList.remove("ok");
}

for (const tab of document.querySelectorAll(".tabs button")) {
  if (tab instanceof HTMLButtonElement) {
    tab.addEventListener("click", () => setMode(tab.dataset.mode ?? "login"));
  }
}

function showSignIn() {
  authBox.classList.remove("hidden");
  ordersPage.classList.add("hidden");
  signOutButton.classList.add("hidden");
  adminLink.classList.add("hidden");
}

////////// SUBMIT THE FORM
authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!(authForm instanceof HTMLFormElement)) return;

  const formData = new FormData(authForm);
  const body = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  };

  authStatus.classList.remove("ok");
  authStatus.textContent = "One moment…";

  try {
    const response = await fetch(apiUrl("/auth/" + mode), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const result: unknown = await response.json();
    const error = objectProperty(result, "error");

    if (!response.ok) {
      authStatus.textContent = typeof error === "string" ? error : "Something went wrong";
      return;
    }

    if (mode === "register") {
      setMode("login");
      authStatus.textContent = "Account created! Now sign in.";
      authStatus.classList.add("ok");
      return;
    }

    const token = objectProperty(result, "token");
    if (typeof token !== "string") throw new Error("No token from the server");
    localStorage.setItem("sushi-token", token);
    authForm.reset();
    await loadAccount();
  } catch (error) {
    console.error(error);
    authStatus.textContent = "Could not reach the server. Try again.";
  }
});

////////// ORDER HISTORY
function renderOrders(orders: SavedOrder[]) {
  let active = 0;
  let rolls = 0;
  let spent = 0;
  for (const order of orders) {
    if (order.status !== "done") active++;
    spent = spent + order.total;
    for (const line of order.lines) {
      rolls = rolls + line.quantity;
    }
  }

  getElement("#statOrders").textContent = String(orders.length);
  getElement("#statActive").textContent = String(active);
  getElement("#statRolls").textContent = String(rolls);
  getElement("#statSpent").textContent = money(spent);

  if (orders.length === 0) {
    ordersList.innerHTML = '<div class="empty">No orders yet. <a href="index.html#menu">Choose your first rolls →</a></div>';
    return;
  }

  let html = "";
  for (const order of orders) {
    html += `
      <article class="order status-${safe(order.status)}">
        <div class="order-head">
          <div><h3>Order ${orderNumber(order)}</h3><small>${orderDate(order)}</small></div>
          <span class="badge ${safe(order.status)}">${statusLabel(order.status)}</span>
        </div>
        ${orderBodyHtml(order)}
      </article>`;
  }
  ordersList.innerHTML = html;
}

async function loadAccount() {
  if (!localStorage.getItem("sushi-token")) {
    showSignIn();
    return;
  }

  try {
    const meResponse = await fetch(apiUrl("/auth/me"), { headers: authHeaders() });
    if (!meResponse.ok) {
      localStorage.removeItem("sushi-token");
      showSignIn();
      return;
    }

    const me: unknown = await meResponse.json();
    const user = objectProperty(me, "user");
    const name = objectProperty(user, "name");
    const email = objectProperty(user, "email");
    const role = objectProperty(user, "role");
    if (typeof name !== "string" || typeof email !== "string") throw new Error("Account response was not valid");

    getElement("#userName").textContent = name;
    getElement("#userEmail").textContent = email;
    // The link is only a shortcut. The server checks the role again on the admin page
    adminLink.classList.toggle("hidden", role !== "admin");
    authBox.classList.add("hidden");
    ordersPage.classList.remove("hidden");
    signOutButton.classList.remove("hidden");

    ordersStatus.textContent = "Loading your orders…";
    const ordersResponse = await fetch(apiUrl("/api/my-orders"), { headers: authHeaders() });
    if (!ordersResponse.ok) throw new Error("Could not load orders");

    const orders = readOrderList(await ordersResponse.json());
    if (!orders) throw new Error("Orders response was not valid");
    ordersStatus.textContent = "";
    renderOrders(orders);
  } catch (error) {
    console.error(error);
    ordersStatus.textContent = "Could not load your orders. Try again.";
  }
}

signOutButton.addEventListener("click", () => {
  localStorage.removeItem("sushi-token");
  showSignIn();
});

void loadAccount();
