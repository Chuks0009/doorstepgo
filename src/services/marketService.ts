/* =====================================================================
   MARKETPLACE — orders are a Lovable Cloud collection (market_orders),
   loaded and written back by cloudSync like bookings and deliveries.
   The cart stays on this device until checkout.
   ===================================================================== */
import type { MarketOrder, MarketOrderItem, MarketOrderStatus } from '@/types';
import { KEYS, storage } from './storage';
import { getCurrentUser } from './session';
import { findProduct, marketDeliveryFee } from '@/data/market';
import { makeReference, uid } from '@/utils';

const now = () => new Date().toISOString();

/* ---------- Cart ---------- */
export interface CartLine { productId: string; qty: number }
export interface CustomLine { id: string; name: string; qty: number }
export interface Cart { lines: CartLine[]; custom: CustomLine[] }
const EMPTY_CART: Cart = { lines: [], custom: [] };

export const cartService = {
  get: () => storage.get<Cart>(KEYS.marketCart, EMPTY_CART),
  setQty(productId: string, qty: number) {
    storage.update<Cart>(KEYS.marketCart, EMPTY_CART, (c) => {
      if (qty <= 0) return { ...c, lines: c.lines.filter((l) => l.productId !== productId) };
      const exists = c.lines.some((l) => l.productId === productId);
      return { ...c, lines: exists ? c.lines.map((l) => (l.productId === productId ? { ...l, qty } : l)) : [...c.lines, { productId, qty }] };
    });
  },
  addCustom(name: string, qty: number) {
    storage.update<Cart>(KEYS.marketCart, EMPTY_CART, (c) => ({ ...c, custom: [...c.custom, { id: uid(), name, qty }] }));
  },
  setCustomQty(id: string, qty: number) {
    storage.update<Cart>(KEYS.marketCart, EMPTY_CART, (c) => ({ ...c, custom: qty > 0 ? c.custom.map((x) => (x.id === id ? { ...x, qty } : x)) : c.custom.filter((x) => x.id !== id) }));
  },
  clear: () => storage.set(KEYS.marketCart, EMPTY_CART),
};

/** Resolve a cart into order lines + subtotal (custom items are priced later). */
export function cartToItems(cart: Cart): { items: MarketOrderItem[]; subtotal: number; count: number } {
  const items: MarketOrderItem[] = [];
  for (const l of cart.lines) {
    const prod = findProduct(l.productId);
    if (prod) items.push({ productId: prod.id, name: prod.name, unit: prod.unit, price: prod.price, qty: l.qty, emoji: prod.emoji });
  }
  for (const c of cart.custom) items.push({ name: c.name, unit: 'As described', price: 0, qty: c.qty, emoji: '📝', custom: true });
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const count = items.reduce((s, i) => s + i.qty, 0);
  return { items, subtotal, count };
}

const listOrders = () => storage.get<MarketOrder[]>(KEYS.marketOrders, []);

function write(id: string, fn: (o: MarketOrder) => MarketOrder) {
  let next: MarketOrder | undefined;
  storage.update<MarketOrder[]>(KEYS.marketOrders, [], (all) =>
    all.map((o) => {
      if (o.id !== id) return o;
      next = fn(o);
      return next;
    }),
  );
  return next;
}

export const marketService = {
  list: listOrders,
  get: (ref: string) => listOrders().find((o) => o.reference.toLowerCase() === ref.trim().toLowerCase() || o.id === ref),
  /** Orders are visible to their owner and to admins once signed in. */
  async lookup(ref: string): Promise<MarketOrder | undefined> {
    return marketService.get(ref);
  },

  async create(input: { cart: Cart; customer: MarketOrder['customer']; deliveryWindow: string; notes?: string; userId?: string }): Promise<MarketOrder> {
    const user = getCurrentUser();
    if (!user) throw new Error('Please sign in to place your order.');
    const { items, subtotal } = cartToItems(input.cart);
    const deliveryFee = marketDeliveryFee(input.customer.areaId);
    const at = now();
    const order: MarketOrder = {
      id: uid(), reference: makeReference('MK'), userId: user.id, items, subtotal, deliveryFee, adjustment: 0, total: subtotal + deliveryFee,
      customer: input.customer, deliveryWindow: input.deliveryWindow, notes: input.notes, paid: false, status: 'placed',
      history: [{ status: 'placed', at }], createdAt: at,
    };
    storage.update<MarketOrder[]>(KEYS.marketOrders, [], (all) => [order, ...all]);
    cartService.clear();
    return order;
  },

  /** Admin: move an order to a new status, with an optional message to the customer. */
  setStatus(id: string, status: MarketOrderStatus, note?: string) {
    return write(id, (o) => ({
      ...o,
      status,
      paid: status === 'cancelled' ? o.paid : ['paid', 'packing', 'out_for_delivery', 'delivered'].includes(status),
      history: [...o.history, { status, at: now(), note: note?.trim() || undefined }],
    }));
  },

  /** Admin: set the extra amount for custom shopping-list items (or a price correction). */
  setAdjustment(id: string, adjustment: number) {
    return write(id, (o) => ({ ...o, adjustment, total: o.subtotal + o.deliveryFee + adjustment }));
  },
};
