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
    const orders2 = [];
    for (const item of value) {
      const order = readOrder(item);
      if (!order) return null;
      orders2.push(order);
    }
    return orders2;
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

  // src/admin.ts
  var adminStatus = getElement("#adminStatus");
  var dashboard = getElement("#dashboard");
  var adminList = getElement("#adminList");
  var filters = getElement("#filters");
  var orders = [];
  var messages = [];
  var filter = "all";
  function readMessages(value) {
    if (!Array.isArray(value)) return null;
    const list = [];
    for (const item of value) {
      const createdAt = objectProperty(item, "createdAt");
      const name = objectProperty(item, "name");
      const email = objectProperty(item, "email");
      const message = objectProperty(item, "message");
      if (typeof createdAt !== "string" || typeof name !== "string" || typeof email !== "string" || typeof message !== "string") {
        return null;
      }
      list.push({ createdAt, name, email, message });
    }
    return list;
  }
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
      let html2 = "";
      for (const item of messages) {
        const date = new Date(item.createdAt).toLocaleString("en-US");
        html2 += `
        <article class="message">
          <div class="message-head">
            <strong>${safe(item.name)} \xB7 <a href="mailto:${safe(item.email)}">${safe(item.email)}</a></strong>
            <small>${safe(date)}</small>
          </div>
          <p>${safe(item.message)}</p>
        </article>`;
      }
      adminList.innerHTML = html2;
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
      if (order.customerEmail) email = " \xB7 " + safe(order.customerEmail);
      html += `
      <article class="order status-${safe(order.status)}">
        <div class="order-head">
          <div>
            <h3>${orderNumber(order)} \u2014 ${safe(order.customerName)}</h3>
            <small>${orderDate(order)} \xB7 \u{1F4DE} ${safe(order.customerPhone)}${email}</small>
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
  async function load() {
    if (!localStorage.getItem("sushi-token")) {
      adminStatus.innerHTML = 'Sign in first. <a href="account.html">Go to sign in \u2192</a>';
      return;
    }
    try {
      const ordersResponse = await fetch(apiUrl("/api/admin/orders"), { headers: authHeaders() });
      if (ordersResponse.status === 401 || ordersResponse.status === 403) {
        adminStatus.innerHTML = 'Only admins can open this page. <a href="account.html">Go to your account \u2192</a>';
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
      getElement("#updatedAt").textContent = "Updated at " + (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US");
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
  adminList.addEventListener("click", async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !target.dataset.id || !target.dataset.status) return;
    target.disabled = true;
    const response = await fetch(apiUrl("/api/admin/orders/" + encodeURIComponent(target.dataset.id) + "/status"), {
      method: "PUT",
      headers: authHeaders(),
      body: JSON.stringify({ status: target.dataset.status })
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
})();
