export type SavedOrder = {
  token: string;
  orderNumber: string;
  createdAt: string;
  totalFcfa?: number;
};

const KEY = "speedrepas.orders.v1";

export function getSavedOrders(): SavedOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => item?.token) : [];
  } catch {
    return [];
  }
}

export function saveOrder(order: SavedOrder) {
  if (typeof window === "undefined") return;
  const current = getSavedOrders().filter((item) => item.token !== order.token);
  window.localStorage.setItem(KEY, JSON.stringify([order, ...current].slice(0, 20)));
  window.dispatchEvent(new Event("speedrepas:orders-updated"));
}
