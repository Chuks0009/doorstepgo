/* =====================================================================
   MARKETPLACE — orders are stored in Lovable Cloud (market_orders) and
   update live; the cart stays on this device until checkout.
   ===================================================================== */
import type { MarketOrder, MarketOrderItem, MarketOrderStatus, User } from '@/types';
import { KEYS, storage } from './storage';
import { upsertLocal } from './live';
import { friendlyError, supabase } from './supabase';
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

const toRow = (o: MarketOrder) => {
  const { id, reference, userId, createdAt, ...data } = o;
  void createdAt;
  return { id, reference, user_id: userId ?? null, status: o.status, data };
};

/** Optimistic staff update, rolled back if the database refuses it. */
function write(id: string, fn: (o: MarketOrder) => MarketOrder) {
  const prev = listOrders().find((o) => o.id === id);
  if (!prev) return undefined;
  const next = fn(prev);
  upsertLocal(KEYS.marketOrders, next);
  const row = toRow(next);
  void supabase.from('market_orders').update({ status: row.status, data: row.data }).eq('id', id).then(({ error }) => {
    if (error) {
      upsertLocal(KEYS.marketOrders, prev);
      window.dispatchEvent(new CustomEvent('dsg:write-error', { detail: friendlyError(error, 'Your change could not be saved.') }));
    }
  });
  return next;
}

export const marketService = {
  list: listOrders,
  get: (ref: string) => listOrders().find((o) => o.reference.toLowerCase() === ref.trim().toLowerCase() || o.id === ref),
  /** Cached order if visible to this account, otherwise a public lookup by reference. */
  async lookup(ref: string): Promise<MarketOrder | undefined> {
    const cached = marketService.get(ref);
    if (cached) return cached;
    const { data, error } = await supabase.rpc('track_reference', { p_kind: 'market', p_reference: ref.trim() });
    if (error) throw new Error(friendlyError(error));
    return (data ?? undefined) as MarketOrder | undefined;
  },

  async create(input: { cart: Cart; customer: MarketOrder['customer']; deliveryWindow: string; notes?: string; userId?: string }): Promise<MarketOrder> {
    const { items, subtotal } = cartToItems(input.cart);
    const deliveryFee = marketDeliveryFee(input.customer.areaId);
    const at = now();
    const user = storage.get<User | null>(KEYS.profile, null);
    const order: MarketOrder = {
      id: uid(), reference: makeReference('MK'), userId: user?.id, items, subtotal, deliveryFee, adjustment: 0, total: subtotal + deliveryFee,
      customer: input.customer, deliveryWindow: input.deliveryWindow, notes: input.notes, paid: false, status: 'placed',
      history: [{ status: 'placed', at }], createdAt: at,
    };
    const { error } = await supabase.from('market_orders').insert(toRow(order));
    if (error) throw new Error(friendlyError(error, 'We could not place your order. Please try again.'));
    if (user) upsertLocal(KEYS.marketOrders, order);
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
