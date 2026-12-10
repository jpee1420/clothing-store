const formatCurrency = (amount) =>
  `₱${Number(amount).toLocaleString("en-PH", {
    maximumFractionDigits: 0,
  })}`;

const escapeHTML = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });

export function renderCatalog(products, { onAddToCart, onInspectProduct }) {
  const grid = document.getElementById("product-grid");
  const emptyState = document.getElementById("empty-state");
  grid.replaceChildren();
  emptyState.hidden = products.length > 0;

  products.forEach((product) => {
    const card = document.createElement("article");
    card.className = "product-card";
    card.innerHTML = `
      <button class="product-card__view" type="button" aria-label="View ${escapeHTML(product.title)} details">
        <span class="product-card__media">
          <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.title)}" loading="lazy" />
          <span class="product-card__quick-view">QUICK VIEW</span>
        </span>
        <span class="product-card__body">
          <span class="product-card__category">${escapeHTML(product.category)}</span>
          <span class="product-card__title">${escapeHTML(product.title)}</span>
          <span class="product-card__price">${formatCurrency(product.price)}</span>
        </span>
      </button>
      <button class="product-card__add" type="button">Add to bag</button>
    `;

    card
      .querySelector(".product-card__view")
      .addEventListener("click", () => onInspectProduct(product));
    card
      .querySelector(".product-card__add")
      .addEventListener("click", () => onAddToCart(product));

    grid.appendChild(card);
  });
}

export function openProductModal(product) {
  document.getElementById("pm-image").src = product.image;
  document.getElementById("pm-image").alt = product.title;
  document.getElementById("pm-category").textContent = product.category;
  document.getElementById("pm-title").textContent = product.title;
  document.getElementById("pm-price").textContent = formatCurrency(product.price);
  document.getElementById("pm-desc").textContent = product.description;

  const stage = document.getElementById("pm-stage");
  stage.classList.remove("is-zoomed");
  document.getElementById("pm-image").style.transformOrigin = "center center";
  document.getElementById("pm-zoom-hint").textContent = "Click image to zoom";
}

export function renderCartUI(summary, { onUpdateQty, onRemove }) {
  document.getElementById("cart-count").textContent = summary.totalCount;
  document.getElementById("open-cart-btn").setAttribute(
    "aria-label",
    `Open shopping bag, ${summary.totalCount} ${summary.totalCount === 1 ? "item" : "items"}`
  );
  document.getElementById("drawer-count").textContent = summary.totalCount;
  document.getElementById("cart-subtotal").textContent = formatCurrency(summary.subtotal);

  const shipping = document.getElementById("cart-shipping");
  shipping.textContent =
    summary.subtotal === 0
      ? "—"
      : summary.shipping === 0
        ? "FREE"
        : formatCurrency(summary.shipping);

  document.getElementById("proceed-checkout-btn").disabled = summary.items.length === 0;
  const container = document.getElementById("cart-items-container");

  if (!summary.items.length) {
    container.innerHTML = '<p class="cart-empty">Your shopping bag is waiting for a favorite.</p>';
    return;
  }

  container.innerHTML = summary.items
    .map(
      (item) => `
        <article class="cart-item">
          <img src="${escapeHTML(item.image)}" alt="" class="cart-item__img" />
          <div>
            <h3 class="cart-item__title">${escapeHTML(item.title)}</h3>
            <p class="cart-item__price">${formatCurrency(item.price)} each</p>
            <div class="cart-item__controls">
              <div class="qty-stepper" aria-label="Quantity">
                <button type="button" data-action="dec" data-id="${Number(item.id)}" aria-label="Decrease quantity">−</button>
                <span>${Number(item.quantity)}</span>
                <button type="button" data-action="inc" data-id="${Number(item.id)}" aria-label="Increase quantity">+</button>
              </div>
              <button type="button" class="remove-item-btn" data-action="remove" data-id="${Number(item.id)}">Remove</button>
            </div>
          </div>
        </article>
      `
    )
    .join("");

  container.querySelectorAll("[data-action]").forEach((button) => {
    const id = Number(button.dataset.id);
    const { action } = button.dataset;
    button.addEventListener("click", () => {
      if (action === "inc") onUpdateQty(id, 1);
      if (action === "dec") onUpdateQty(id, -1);
      if (action === "remove") onRemove(id);
    });
  });
}

export function populateCheckoutModal(summary) {
  document.getElementById("modal-subtotal").textContent = formatCurrency(summary.subtotal);
  document.getElementById("modal-shipping").textContent =
    summary.shipping === 0 ? "FREE" : formatCurrency(summary.shipping);
  document.getElementById("modal-total").textContent = formatCurrency(summary.total);
  document.getElementById("checkout-form-view").hidden = false;
  document.getElementById("checkout-receipt-view").hidden = true;
}

export function renderOrderReceipt({ customerName, orderSnapshot }) {
  const orderId = `ARA-${Date.now().toString().slice(-6)}`;
  const date = new Date().toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  document.getElementById("receipt-customer").textContent = customerName;
  document.getElementById("receipt-order-id").textContent = orderId;
  document.getElementById("receipt-date").textContent = date;
  document.getElementById("receipt-amount").textContent = formatCurrency(orderSnapshot.total);
  document.getElementById("receipt-items-list").innerHTML = orderSnapshot.items
    .map(
      (item) =>
        `<li><span>${Number(item.quantity)} × ${escapeHTML(item.title)}</span><strong>${formatCurrency(item.price * item.quantity)}</strong></li>`
    )
    .join("");

  document.getElementById("checkout-form-view").hidden = true;
  document.getElementById("checkout-receipt-view").hidden = false;
}

let toastTimer;
export function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}
