(() => {
  // src/shared/api.ts
  var liveServer = "https://sushi-new.onrender.com";
  function apiUrl(path) {
    if (window.location.hostname.endsWith("github.io")) {
      return liveServer + path;
    }
    return path;
  }

  // src/shared/pages.ts
  function objectProperty(value, key) {
    if (value === null || typeof value !== "object") return void 0;
    return Reflect.get(value, key);
  }
  function textOrNull(value) {
    if (typeof value === "string") return value;
    return null;
  }
  function readOrder(value) {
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
    const lines = [];
    for (const item of items) {
      const quantity = objectProperty(item, "quantity");
      const price = objectProperty(item, "price");
      const product = objectProperty(item, "product");
      const name = objectProperty(product, "name");
      const img = objectProperty(product, "img");
      if (typeof quantity !== "number" || typeof price !== "number") return null;
      if (typeof name !== "string" || typeof img !== "string") return null;
      lines.push({ quantity, price, name, img });
    }
    const order = {
      id,
      createdAt,
      status,
      customerName,
      customerPhone,
      customerEmail: textOrNull(objectProperty(value, "customerEmail")),
      fulfillment,
      address: textOrNull(objectProperty(value, "address")),
      tableNumber: textOrNull(objectProperty(value, "tableNumber")),
      paymentMethod,
      notes: textOrNull(objectProperty(value, "notes")),
      itemsTotal,
      deliveryFee,
      total,
      lines
    };
    return order;
  }
  function readOrderList(value) {
    if (!Array.isArray(value)) return null;
    const orders = [];
    for (const item of value) {
      const order = readOrder(item);
      if (!order) return null;
      orders.push(order);
    }
    return orders;
  }
  function money(amount) {
    return "\xA5 " + amount.toLocaleString("en-US");
  }
  function safe(value) {
    return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  }
  function getElement(selector) {
    const element = document.querySelector(selector);
    if (!(element instanceof HTMLElement)) throw new Error("Page element not found: " + selector);
    return element;
  }
  function authHeaders() {
    return {
      "content-type": "application/json",
      Authorization: "Bearer " + (localStorage.getItem("sushi-token") ?? "")
    };
  }
  function orderNumber(order) {
    return "#" + order.id.slice(0, 8).toUpperCase();
  }
  function orderDate(order) {
    return new Date(order.createdAt).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }
  function statusLabel(status) {
    if (status === "preparing") return "\u{1F468}\u200D\u{1F373} Preparing";
    if (status === "done") return "\u2713 Done";
    return "\u25CF New";
  }
  function fulfillmentLabel(order) {
    if (order.fulfillment === "delivery") return "Delivery to " + (order.address ?? "");
    if (order.fulfillment === "dine_in") return "\u{1F37D} Table " + (order.tableNumber ?? "");
    return "\u{1F961} Pickup";
  }
  function orderBodyHtml(order) {
    let items = "";
    for (const line of order.lines) {
      items += `<li><img src="${safe(line.img)}" alt=""><span>${safe(line.name)}</span>\xD7${line.quantity} <b>${money(line.price * line.quantity)}</b></li>`;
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

  // src/account.ts
  var authBox = getElement("#authBox");
  var authForm = getElement("#authForm");
  var authTitle = getElement("#authTitle");
  var authStatus = getElement("#authStatus");
  var authSubmit = getElement("#authSubmit");
  var nameField = getElement("#nameField");
  var ordersPage = getElement("#ordersPage");
  var ordersList = getElement("#ordersList");
  var ordersStatus = getElement("#ordersStatus");
  var signOutButton = getElement("#signOutBtn");
  var adminLink = getElement("#adminLink");
  var mode = "login";
  function setMode(newMode) {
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
  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!(authForm instanceof HTMLFormElement)) return;
    const formData = new FormData(authForm);
    const body = {
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim(),
      password: String(formData.get("password") ?? "")
    };
    authStatus.classList.remove("ok");
    authStatus.textContent = "One moment\u2026";
    try {
      const response = await fetch(apiUrl("/auth/" + mode), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = await response.json();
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
  function renderOrders(orders) {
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
      ordersList.innerHTML = '<div class="empty">No orders yet. <a href="index.html#menu">Choose your first rolls \u2192</a></div>';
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
      const me = await meResponse.json();
      const user = objectProperty(me, "user");
      const name = objectProperty(user, "name");
      const email = objectProperty(user, "email");
      const role = objectProperty(user, "role");
      if (typeof name !== "string" || typeof email !== "string") throw new Error("Account response was not valid");
      getElement("#userName").textContent = name;
      getElement("#userEmail").textContent = email;
      adminLink.classList.toggle("hidden", role !== "admin");
      authBox.classList.add("hidden");
      ordersPage.classList.remove("hidden");
      signOutButton.classList.remove("hidden");
      ordersStatus.textContent = "Loading your orders\u2026";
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
})();
