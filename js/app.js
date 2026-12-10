import { fetchCatalog } from "./api.js";
import { cart } from "./cart.js";
import { initScrollTransitions } from "./scroll.js";
import {
  openProductModal,
  populateCheckoutModal,
  renderCartUI,
  renderCatalog,
  renderOrderReceipt,
  showToast,
} from "./ui.js";

const PRODUCT_MODAL_TRANSITION_MS = 240;
const DRAWER_TRANSITION_MS = 300;

let allProducts = [];
let activeCategory = "all";
let searchTerm = "";
let selectedProduct = null;
let productReturnFocus = null;
let checkoutReturnFocus = null;
let pendingCheckoutTimer = 0;

const productModal = document.getElementById("product-modal");
const checkoutModal = document.getElementById("checkout-modal");
const cartDrawer = document.getElementById("cart-drawer");
const cartBackdrop = document.getElementById("cart-backdrop");

function updateBodyLock() {
  const isOpen =
    !productModal.hidden ||
    !checkoutModal.hidden ||
    !cartBackdrop.hidden;
  document.body.classList.toggle("is-locked", isOpen);
}

function openLayer(layer) {
  layer.hidden = false;
  layer.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => layer.classList.add("is-open"));
  updateBodyLock();
}

function closeLayer(layer, delay = PRODUCT_MODAL_TRANSITION_MS) {
  layer.classList.remove("is-open");
  layer.setAttribute("aria-hidden", "true");
  window.setTimeout(() => {
    if (layer.classList.contains("is-open")) return;
    layer.hidden = true;
    updateBodyLock();
  }, delay);
}

function openDrawer() {
  const drawerButton = document.getElementById("open-cart-btn");
  drawerButton.blur();
  cartDrawer.inert = false;
  cartDrawer.setAttribute("aria-hidden", "false");
  cartBackdrop.hidden = false;
  cartBackdrop.setAttribute("aria-hidden", "false");
  updateBodyLock();
  requestAnimationFrame(() => {
    cartBackdrop.classList.add("is-open");
    cartDrawer.classList.add("is-open");
    document.getElementById("close-cart-btn").focus();
  });
}

function closeDrawer({ restoreFocus = true } = {}) {
  cartDrawer.classList.remove("is-open");
  cartDrawer.setAttribute("aria-hidden", "true");
  cartDrawer.inert = true;
  cartBackdrop.classList.remove("is-open");
  cartBackdrop.setAttribute("aria-hidden", "true");
  window.setTimeout(() => {
    if (cartDrawer.classList.contains("is-open")) return;
    cartBackdrop.hidden = true;
    updateBodyLock();
    if (restoreFocus) document.getElementById("open-cart-btn").focus();
  }, DRAWER_TRANSITION_MS);
}

function openProduct(product, trigger) {
  selectedProduct = product;
  productReturnFocus = trigger;
  openProductModal(product);
  openLayer(productModal);
  productModal.querySelector('[role="dialog"]').focus();
}

function closeProduct() {
  closeLayer(productModal);
  if (productReturnFocus instanceof HTMLElement) {
    window.setTimeout(() => productReturnFocus.focus(), PRODUCT_MODAL_TRANSITION_MS);
  }
}

function openCheckout() {
  checkoutReturnFocus = document.getElementById("open-cart-btn");
  populateCheckoutModal(cart.getSummary());
  closeDrawer({ restoreFocus: false });
  openLayer(checkoutModal);
  checkoutModal.querySelector('[role="dialog"]').focus();
}

function closeCheckout({ reset = true } = {}) {
  closeLayer(checkoutModal);
  if (reset) document.getElementById("checkout-form").reset();
  if (checkoutReturnFocus instanceof HTMLElement) {
    window.setTimeout(() => checkoutReturnFocus.focus(), PRODUCT_MODAL_TRANSITION_MS);
  }
}

function handleAddToCart(product) {
  cart.addItem(product);
  showToast(`${product.title} added to your bag.`);
}

function getVisibleProducts() {
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
  return allProducts.filter((product) => {
    const matchesCategory =
      activeCategory === "all" || product.category === activeCategory;
    const matchesSearch =
      !normalizedSearch ||
      `${product.title} ${product.category} ${product.description}`
        .toLocaleLowerCase()
        .includes(normalizedSearch);
    return matchesCategory && matchesSearch;
  });
}

function renderFilteredProducts() {
  renderCatalog(getVisibleProducts(), {
    onAddToCart: handleAddToCart,
    onInspectProduct: (product) => openProduct(product, document.activeElement),
  });
}

function setCategory(button) {
  activeCategory = button.dataset.category;
  document.querySelectorAll(".filter-btn").forEach((filterButton) => {
    const isActive = filterButton === button;
    filterButton.classList.toggle("is-active", isActive);
    filterButton.setAttribute("aria-pressed", String(isActive));
  });
  renderFilteredProducts();
}

function toggleSearch() {
  const searchForm = document.getElementById("search-form");
  const searchButton = document.getElementById("search-toggle");
  const isOpening = searchForm.hidden;
  searchForm.hidden = !isOpening;
  searchButton.setAttribute("aria-expanded", String(isOpening));
  if (isOpening) {
    document.getElementById("product-search").focus();
  } else {
    const searchInput = document.getElementById("product-search");
    searchInput.value = "";
    searchTerm = "";
    renderFilteredProducts();
  }
}

function closeMobileNavigation() {
  const navigation = document.getElementById("primary-navigation");
  const toggle = document.getElementById("mobile-menu-toggle");
  navigation.classList.remove("is-open");
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-label", "Open navigation");
}

function trapFocus(container, event) {
  if (event.key !== "Tab") return;
  const focusable = [...container.querySelectorAll(
    'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
  )].filter((element) => !element.hidden && !element.closest("[hidden]"));
  if (!focusable.length) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function setupEventListeners() {
  document.getElementById("open-cart-btn").addEventListener("click", openDrawer);
  document.getElementById("close-cart-btn").addEventListener("click", () => closeDrawer());
  cartBackdrop.addEventListener("click", () => closeDrawer());

  document.getElementById("featured-grid").addEventListener("click", (event) => {
    const trigger = event.target.closest(".product-trigger");
    if (!trigger) return;
    const product = allProducts.find((item) => item.id === Number(trigger.dataset.productId));
    if (product) openProduct(product, trigger);
  });

  document.getElementById("close-product-modal-btn").addEventListener("click", closeProduct);
  productModal.addEventListener("click", (event) => {
    if (event.target === productModal) closeProduct();
  });
  document.getElementById("pm-add-btn").addEventListener("click", () => {
    if (!selectedProduct) return;
    handleAddToCart(selectedProduct);
    closeProduct();
  });

  const productStage = document.getElementById("pm-stage");
  productStage.addEventListener("click", (event) => {
    const image = document.getElementById("pm-image");
    const isZoomed = productStage.classList.toggle("is-zoomed");
    if (isZoomed) {
      const bounds = productStage.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width) * 100;
      const y = ((event.clientY - bounds.top) / bounds.height) * 100;
      image.style.transformOrigin = `${x}% ${y}%`;
      document.getElementById("pm-zoom-hint").textContent = "Click to reset zoom";
    } else {
      image.style.transformOrigin = "center center";
      document.getElementById("pm-zoom-hint").textContent = "Click image to zoom";
    }
  });

  document.getElementById("proceed-checkout-btn").addEventListener("click", openCheckout);
  document.getElementById("close-modal-btn").addEventListener("click", () => closeCheckout());
  document.getElementById("continue-shopping-btn").addEventListener("click", () => closeCheckout());
  checkoutModal.addEventListener("click", (event) => {
    if (event.target === checkoutModal) closeCheckout();
  });

  document.getElementById("checkout-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!cart.getSummary().items.length) {
      closeCheckout();
      showToast("Your bag is empty.");
      return;
    }

    const submitButton = document.getElementById("pay-now-btn");
    const customerName = document.getElementById("customer-name").value.trim();
    const orderSnapshot = cart.getSummary();
    submitButton.disabled = true;
    submitButton.textContent = "Preparing sample order…";
    window.clearTimeout(pendingCheckoutTimer);
    pendingCheckoutTimer = window.setTimeout(() => {
      cart.clear();
      renderOrderReceipt({ customerName, orderSnapshot });
      submitButton.disabled = false;
      submitButton.textContent = "Review sample order";
    }, 350);
  });

  document.getElementById("contact-form").addEventListener("submit", (event) => {
    event.preventDefault();
    document.getElementById("contact-form-status").textContent =
      "Your message wasn't sent because this preview form isn't connected to customer service yet.";
  });

  document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => setCategory(button));
  });

  const searchInput = document.getElementById("product-search");
  searchInput.addEventListener("input", () => {
    searchTerm = searchInput.value;
    renderFilteredProducts();
  });
  document.getElementById("search-toggle").addEventListener("click", toggleSearch);

  const menuToggle = document.getElementById("mobile-menu-toggle");
  menuToggle.addEventListener("click", () => {
    const navigation = document.getElementById("primary-navigation");
    const isOpen = navigation.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
  document.querySelectorAll(".primary-navigation a").forEach((link) => {
    link.addEventListener("click", closeMobileNavigation);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!productModal.hidden) closeProduct();
      else if (!checkoutModal.hidden) closeCheckout();
      else if (!cartBackdrop.hidden) closeDrawer();
      else {
        closeMobileNavigation();
        if (!document.getElementById("search-form").hidden) toggleSearch();
      }
    }

    if (!productModal.hidden) {
      trapFocus(productModal.querySelector('[role="dialog"]'), event);
    } else if (!checkoutModal.hidden) {
      trapFocus(checkoutModal.querySelector('[role="dialog"]'), event);
    } else if (!cartBackdrop.hidden) {
      trapFocus(cartDrawer, event);
    }
  });
}

async function init() {
  initScrollTransitions();
  cart.subscribe((summary) =>
    renderCartUI(summary, {
      onUpdateQty: (id, delta) => cart.updateQuantity(id, delta),
      onRemove: (id) => cart.removeItem(id),
    })
  );
  renderCartUI(cart.getSummary(), {
    onUpdateQty: (id, delta) => cart.updateQuantity(id, delta),
    onRemove: (id) => cart.removeItem(id),
  });

  setupEventListeners();
  allProducts = await fetchCatalog();
  renderFilteredProducts();
}

document.addEventListener("DOMContentLoaded", init);
