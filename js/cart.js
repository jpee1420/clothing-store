const STORAGE_KEY = "ara_style_cart_v1";
const FREE_SHIPPING_THRESHOLD = 5000;
const FLAT_SHIPPING_RATE = 150;

class CartStore {
  constructor() {
    this.items = this.loadFromStorage();
    this.listeners = new Set();
  }

  loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      return parsed.filter(
        (item) =>
          Number.isFinite(Number(item.id)) &&
          Number.isFinite(Number(item.price)) &&
          Number.isFinite(Number(item.quantity)) &&
          Number(item.quantity) > 0
      );
    } catch (error) {
      console.warn("Could not restore the saved shopping bag.", error);
      return [];
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
    } catch (error) {
      console.warn("Could not save the shopping bag in this browser.", error);
    }
    this.notify();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    const summary = this.getSummary();
    this.listeners.forEach((listener) => listener(summary));
  }

  addItem(product) {
    const existing = this.items.find((item) => item.id === product.id);
    if (existing) {
      existing.quantity += 1;
    } else {
      this.items.push({
        id: product.id,
        title: product.title,
        price: Number(product.price),
        image: product.image,
        quantity: 1,
      });
    }
    this.save();
  }

  updateQuantity(productId, delta) {
    const item = this.items.find((entry) => entry.id === productId);
    if (!item) return;

    item.quantity += delta;
    if (item.quantity <= 0) {
      this.removeItem(productId);
      return;
    }
    this.save();
  }

  removeItem(productId) {
    this.items = this.items.filter((item) => item.id !== productId);
    this.save();
  }

  clear() {
    this.items = [];
    this.save();
  }

  getSummary() {
    const totalCount = this.items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = this.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping =
      subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_RATE;

    return {
      items: [...this.items],
      totalCount,
      subtotal,
      shipping,
      total: subtotal + shipping,
    };
  }
}

export const cart = new CartStore();
