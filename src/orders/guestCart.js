import { bookFormat, cartKey } from "../shared/bookFormats.js";

export function mergeCarts(customer, guest) {
  const items = new Map(customer.map(item => [cartKey(item), item]));
  for (const item of guest) {
    const key = cartKey(item);
    const existing = items.get(key);
    if (!existing) items.set(key, item);
    else if (bookFormat(item) === "paper") {
      items.set(key, { ...existing, quantity: Math.min(99, existing.quantity + item.quantity) });
    }
  }
  return [...items.values()];
}

export function transferGuestCart(userId) {
  try {
    const key = "book-cart-" + userId;
    const guest = JSON.parse(localStorage.getItem("book-cart-guest") || "[]");
    if (!guest.length) return;
    const customer = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify(mergeCarts(customer, guest)));
    localStorage.removeItem("book-cart-guest");
  } catch {
    // Keep the guest cart if browser storage is unavailable.
  }
}

let deviceKey;
export function guestKey() {
  if (deviceKey) return deviceKey;
  const saved = localStorage.getItem("book-guest-key");
  if (/^[a-f0-9]{64}$/.test(saved)) return (deviceKey = saved);
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  deviceKey = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem("book-guest-key", deviceKey);
  return deviceKey;
}
