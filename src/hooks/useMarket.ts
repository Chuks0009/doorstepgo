import { useMemo } from 'react';
import { useStore } from './index';
import { KEYS } from '@/services/storage';
import { cartService, cartToItems, marketService } from '@/services/marketService';

export const useMarketOrders = () => useStore(KEYS.marketOrders, marketService.list);
export const useCart = () => useStore(KEYS.marketCart, cartService.get);

/** Cart resolved to priced lines, plus quick lookups for product cards. */
export function useCartSummary() {
  const cart = useCart();
  return useMemo(() => {
    const qtyOf = Object.fromEntries(cart.lines.map((l) => [l.productId, l.qty])) as Record<string, number>;
    return { cart, qtyOf, ...cartToItems(cart) };
  }, [cart]);
}
