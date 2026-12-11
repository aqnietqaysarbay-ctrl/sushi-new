(() => {
  // src/shared/api.ts
  var liveServer = "https://sushi-new.onrender.com";
  function apiUrl(path) {
    if (window.location.hostname.endsWith("github.io")) {
      return liveServer + path;
    }
    return path;
  }

  // src/frontend.ts
  var cart = /* @__PURE__ */ new Map();
  var menuCards = Array.from(document.querySelectorAll(".card"));
  var products = /* @__PURE__ */ new Map();
  var cartOverlay = document.querySelector(".cart-overlay");
  var finalOverlay = document.querySelector(".final");
  var orderForm = document.querySelector("#orderForm");
  var orderStatus = document.querySelector("#orderStatus");
  var fulfillmentField = document.querySelector("#fulfillment");
  var deliverySpeedField = document.querySelector("#deliverySpeed");
  var deliveryOptions = document.querySelector("#deliveryOptions");
  var addressField = document.querySelector("#deliveryAddress");
  var tableField = document.querySelector("#tableNumber");
  var paymentField = document.querySelector("#paymentMethod");
  var orderTimingField = document.querySelector("#orderTiming");
  var scheduledAtField = document.querySelector("#scheduledAt");
  var money = (amount) => `\xA5 ${amount.toLocaleString("en-US")}`;
  var safe = (value) => value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character] ?? character);
  function selectedExtras() {
    return Array.from(document.querySelectorAll('input[name="extras"]:checked')).map((field) => field.value);
  }
  function deliveryCharge() {
    if (fulfillmentField?.value !== "delivery") return 0;
    return deliverySpeedField?.value === "express" ? 900 : 500;
  }
  function updateCheckoutFields() {
    const fulfillment = fulfillmentField?.value ?? "delivery";
    const needsDelivery = fulfillment === "delivery";
    const needsTable = fulfillment === "dine_in";
    if (deliveryOptions) deliveryOptions.classList.toggle("hidden", !needsDelivery);
    if (addressField) {
      addressField.classList.toggle("hidden", !needsDelivery);
      addressField.required = needsDelivery;
    }
    if (tableField) {
      tableField.classList.toggle("hidden", !needsTable);
      tableField.required = needsTable;
    }
    if (paymentField) {
      const cardOption = paymentField.querySelector('option[value="card_on_delivery"]');
      const counterOption = paymentField.querySelector('option[value="at_counter"]');
      if (cardOption) cardOption.hidden = !needsDelivery;
      if (counterOption) counterOption.hidden = needsDelivery;
      if (needsDelivery && paymentField.value === "at_counter") paymentField.value = "cash";
      if (!needsDelivery && paymentField.value === "card_on_delivery") paymentField.value = "at_counter";
    }
    const scheduleLater = orderTimingField?.value === "scheduled";
    if (scheduledAtField) {
      scheduledAtField.classList.toggle("hidden", !scheduleLater);
      scheduledAtField.required = scheduleLater;
      if (scheduleLater && !scheduledAtField.value) {
        const soon = new Date(Date.now() + 60 * 60 * 1e3);
        soon.setMinutes(Math.ceil(soon.getMinutes() / 15) * 15, 0, 0);
        scheduledAtField.value = new Date(soon.getTime() - soon.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
      }
    }
    const note = document.querySelector(".checkout-payment-note");
    if (note) note.textContent = needsDelivery ? "No card details are collected here. Pay the courier when your order arrives." : "No card details are collected here. Pay when you pick up your order or at your table.";
    renderCart();
  }
  function renderCart() {
    const cartLines = document.querySelector("#cartLines");
    const subtotalLabel = document.querySelector("#itemsTotal");
    const deliveryLabel = document.querySelector("#deliveryFee");
    const totalLabel = document.querySelector("#cartTotal");
    const headerTotal = document.querySelector("#cartItemPrice");
    if (!cartLines || !subtotalLabel || !deliveryLabel || !totalLabel || !headerTotal) return;
    cartLines.replaceChildren();
    let itemTotal = 0;
    for (const [productId, quantity] of cart) {
      const item = products.get(productId);
      if (!item) continue;
      itemTotal += item.price * quantity;
      const row = document.createElement("div");
      row.className = "cart-line";
      const title = document.createElement("span");
      title.className = "cart-line-name";
      title.textContent = item.name;
      const controls = document.createElement("div");
      controls.className = "quantity-controls";
      const decrease = document.createElement("button");
      decrease.type = "button";
      decrease.textContent = "\u2212";
      decrease.setAttribute("aria-label", `Remove one ${item.name}`);
      decrease.addEventListener("click", () => changeQuantity(productId, -1));
      const count = document.createElement("span");
      count.textContent = String(quantity);
      const increase = document.createElement("button");
      increase.type = "button";
      increase.textContent = "+";
      increase.setAttribute("aria-label", `Add one ${item.name}`);
      increase.addEventListener("click", () => changeQuantity(productId, 1));
      const linePrice = document.createElement("strong");
      linePrice.textContent = money(item.price * quantity);
      controls.append(decrease, count, increase);
      row.append(title, controls, linePrice);
      cartLines.append(row);
    }
    const extraPrices = { cola: 200, miso_soup: 180 };
    const extrasTotal = selectedExtras().reduce((total2, extra) => total2 + extraPrices[extra], 0);
    const foodTotal = itemTotal + extrasTotal;
    const delivery = deliveryCharge();
    const total = foodTotal + delivery;
    subtotalLabel.textContent = money(foodTotal);
    deliveryLabel.textContent = money(delivery);
    totalLabel.textContent = money(total);
    headerTotal.textContent = money(total);
  }
  function changeQuantity(productId, change) {
    const current = cart.get(productId) ?? 0;
    const quantity = Math.max(0, Math.min(20, current + change));
    if (quantity === 0) cart.delete(productId);
    else cart.set(productId, quantity);
    renderCart();
  }
  function addToCart(item) {
    const current = cart.get(item.id) ?? 0;
    if (current >= 20) {
      if (orderStatus) orderStatus.textContent = "You can add up to 20 of each menu item.";
      cartOverlay?.classList.remove("hidden");
      return;
    }
    cart.set(item.id, current + 1);
    if (orderStatus) orderStatus.textContent = "";
    renderCart();
    cartOverlay?.classList.remove("hidden");
  }
  function renderMenu(menu) {
    menu.forEach((item, index) => {
      const card = menuCards[index];
      if (!card) return;
      products.set(item.id, item);
      card.innerHTML = `
      <div style="text-align:start">
        <img src="${safe(item.img)}" alt="${safe(item.name)}" />
        <div class="card-content" style="display:flex;flex-direction:column;justify-content:center;align-items:center;gap:30px">
          <h3 style="font-size:30px;margin-left:-20px">${safe(item.name)}</h3>
          <div style="display:flex;flex-direction:row;justify-content:start;align-items:start;gap:70px">
            <div style="display:flex;flex-direction:column;justify-content:center;align-items:start;gap:20px">
              <span><b>Portion:</b> ${safe(item.portion)}</span>
              <span><b>Taste:</b> ${safe(item.taste)}</span>
              <span><b>Spiciness:</b> ${safe(item.spiciness)}</span>
            </div>
            <div style="display:flex;flex-direction:column;justify-content:center;align-items:start;gap:20px">
              <span style="text-align:start"><b>Ingredients:</b> ${safe(item.ingredients)}</span>
              <span><b>Weight:</b> ${safe(item.weight)}</span>
            </div>
          </div>
        </div>
        <div class="card-price">
          <p>${money(item.price)}</p>
          <button class="plus" type="button" aria-label="Add ${safe(item.name)} to order" style="font-size:30px"><b>+</b></button>
        </div>
      </div>`;
      card.querySelector(".plus")?.addEventListener("click", () => addToCart(item));
    });
  }
  async function loadMenu() {
    try {
      const response = await fetch(apiUrl("/api/products"));
      if (!response.ok) throw new Error("Menu could not be loaded.");
      renderMenu(await response.json());
    } catch (error) {
      console.error("Could not load the menu from the Sushi Art API.", error);
    }
  }
  var checkoutButton = document.querySelector(".checkout-pill");
  checkoutButton?.addEventListener("click", () => {
    renderCart();
    cartOverlay?.classList.remove("hidden");
  });
  checkoutButton?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      renderCart();
      cartOverlay?.classList.remove("hidden");
    }
  });
  document.querySelector(".close-cart")?.addEventListener("click", () => cartOverlay?.classList.add("hidden"));
  cartOverlay?.addEventListener("click", (event) => {
    if (event.target === cartOverlay) cartOverlay.classList.add("hidden");
  });
  document.querySelector(".done")?.addEventListener("click", () => finalOverlay?.classList.add("hidden"));
  document.querySelectorAll('input[name="extras"]').forEach((field) => field.addEventListener("change", renderCart));
  fulfillmentField?.addEventListener("change", updateCheckoutFields);
  deliverySpeedField?.addEventListener("change", renderCart);
  orderTimingField?.addEventListener("change", updateCheckoutFields);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      cartOverlay?.classList.add("hidden");
      finalOverlay?.classList.add("hidden");
    }
  });
  orderForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (cart.size === 0) {
      if (orderStatus) orderStatus.textContent = "Add something from the menu before placing your order.";
      return;
    }
    const submitButton = orderForm.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    if (orderStatus) orderStatus.textContent = "Sending your order\u2026";
    const formData = new FormData(orderForm);
    const scheduledAt = String(formData.get("scheduledAt") ?? "").trim();
    const request = {
      items: Array.from(cart, ([productId, quantity]) => ({ productId, quantity })),
      sauce: String(formData.get("sauce") ?? "soy"),
      extras: formData.getAll("extras").map(String),
      fulfillment: String(formData.get("fulfillment") ?? "delivery"),
      deliverySpeed: String(formData.get("deliverySpeed") ?? "standard"),
      orderTiming: String(formData.get("orderTiming") ?? "asap"),
      ...scheduledAt ? { scheduledAt: new Date(scheduledAt).toISOString() } : {},
      customerName: String(formData.get("customerName") ?? ""),
      customerPhone: String(formData.get("customerPhone") ?? ""),
      customerEmail: String(formData.get("customerEmail") ?? ""),
      address: String(formData.get("address") ?? ""),
      tableNumber: String(formData.get("tableNumber") ?? ""),
      paymentMethod: String(formData.get("paymentMethod") ?? "cash"),
      notes: String(formData.get("notes") ?? ""),
      cutlery: formData.has("cutlery")
    };
    try {
      const response = await fetch(apiUrl("/api/orders"), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          // signed in: the order is saved to the account. Guests send no token
          Authorization: "Bearer " + (localStorage.getItem("sushi-token") ?? "")
        },
        body: JSON.stringify(request)
      });
      const result = await response.json();
      if (!response.ok || !result.id || typeof result.total !== "number") throw new Error(result.error ?? "Could not place your order.");
      const fulfillment = request.fulfillment === "dine_in" ? `dine-in table ${request.tableNumber}` : request.fulfillment;
      document.querySelector("#orderConfirmation").textContent = `${request.customerName}, your ${fulfillment} order has been sent to the kitchen.`;
      document.querySelector("#confirmationTotal").textContent = `Order total: ${money(result.total)}`;
      document.querySelector("#confirmationNumber").textContent = `Order number: ${result.id.slice(0, 8).toUpperCase()}`;
      cart.clear();
      orderForm.reset();
      updateCheckoutFields();
      cartOverlay?.classList.add("hidden");
      finalOverlay?.classList.remove("hidden");
      if (orderStatus) orderStatus.textContent = "";
    } catch (error) {
      if (orderStatus) orderStatus.textContent = error instanceof Error ? error.message : "Could not place your order. Please try again.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
  async function loadAccountLink() {
    const accountLink = document.querySelector("#accountLink");
    const token = localStorage.getItem("sushi-token");
    if (!accountLink || !token) return;
    try {
      const response = await fetch(apiUrl("/auth/me"), { headers: { Authorization: "Bearer " + token } });
      if (!response.ok) return;
      const result = await response.json();
      const user = result !== null && typeof result === "object" ? Reflect.get(result, "user") : void 0;
      const name = user !== null && typeof user === "object" ? Reflect.get(user, "name") : void 0;
      const email = user !== null && typeof user === "object" ? Reflect.get(user, "email") : void 0;
      if (typeof name !== "string") return;
      accountLink.textContent = "MY ORDERS";
      const nameField = document.querySelector("#customerName");
      const emailField = document.querySelector("#customerEmail");
      if (nameField && !nameField.value) nameField.value = name;
      if (emailField && !emailField.value && typeof email === "string") emailField.value = email;
    } catch {
    }
  }
  updateCheckoutFields();
  void loadMenu();
  void loadAccountLink();
  var contactForm = document.querySelector("#contactForm");
  contactForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = document.querySelector("#contactStatus");
    const submitButton = contactForm.querySelector('button[type="submit"]');
    const fields = new FormData(contactForm);
    const inquiry = {
      name: String(fields.get("name") ?? ""),
      email: String(fields.get("email") ?? ""),
      message: String(fields.get("message") ?? "")
    };
    if (submitButton) submitButton.disabled = true;
    if (status) status.textContent = "Sending your message\u2026";
    try {
      const response = await fetch(apiUrl("/api/contact"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(inquiry)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Your message could not be sent.");
      contactForm.reset();
      if (status) status.textContent = `Thanks, ${inquiry.name.trim()}. Your message has been received.`;
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : "Please try again.";
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
})();
