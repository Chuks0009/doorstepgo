import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, NotebookPen, Plus, ShoppingBasket, Trash2 } from 'lucide-react';
import type { MarketProduct } from '@/types';
import { Badge, ButtonLink } from '@/components/ui';
import { useCartSummary } from '@/hooks/useMarket';
import { cartService } from '@/services/marketService';
import { MARKET_DEFAULT_DELIVERY_FEE, MARKET_MIN_ORDER, aisleTone, marketDeliveryFees } from '@/data/market';
import { cn, naira } from '@/utils';


/* ---------- Quantity control ---------- */
export function Qty({ value, onChange, label, size = 'md', removable = true }: { value: number; onChange: (n: number) => void; label: string; size?: 'sm' | 'md'; removable?: boolean }) {
  const btn = cn('grid place-items-center rounded-lg font-bold transition hover:bg-white', size === 'sm' ? 'size-8' : 'size-9');
  return (
    <div className="flex items-center gap-0.5 rounded-xl bg-surface-2 p-0.5" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" className={cn(btn, !removable && value <= 1 && 'opacity-30')} disabled={!removable && value <= 1} onClick={() => onChange(value - 1)} aria-label={removable && value === 1 ? `Remove ${label}` : `Decrease ${label}`}>
        {removable && value === 1 ? <Trash2 className="size-3.5 text-crit" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
      </button>
      <output aria-live="polite" className="min-w-7 text-center text-sm font-bold tabular-nums">{value}</output>
      <button type="button" className={btn} onClick={() => onChange(Math.min(99, value + 1))} aria-label={`Increase ${label}`}>
        <Plus className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/* ---------- Product card ---------- */
export function ProductCard({ product, qty }: { product: MarketProduct; qty: number }) {
  const label = `${product.name}, ${product.unit}`;
  return (
    <motion.article layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={cn('group flex flex-col overflow-hidden rounded-2xl border bg-white transition', qty ? 'border-go-400 shadow-[0_10px_30px_-14px_rgb(255_106_19/0.5)]' : 'border-line hover:-translate-y-0.5 hover:shadow-soft')}>
      <div className={cn('relative grid aspect-[4/3] place-items-center bg-gradient-to-br', aisleTone[product.category])}>
        <span aria-hidden className="text-5xl drop-shadow-sm transition-transform duration-300 group-hover:scale-110 sm:text-6xl">{product.emoji}</span>
        {product.tag && <Badge tone="go" className="absolute top-2.5 left-2.5">{product.tag}</Badge>}
        {qty > 0 && <span className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full bg-go-500 text-xs font-bold text-white" aria-hidden>{qty}</span>}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="text-sm leading-snug font-semibold text-ink-900">{product.name}</h3>
        <p className="mt-0.5 text-xs text-muted">{product.unit}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <p className="font-display font-bold text-ink-900 tabular-nums">{naira(product.price)}</p>
          {qty > 0 ? (
            <Qty size="sm" value={qty} label={label} onChange={(n) => cartService.setQty(product.id, n)} />
          ) : (
            <button type="button" onClick={() => cartService.setQty(product.id, 1)} aria-label={`Add ${label} to basket`} className="inline-flex h-9 items-center gap-1 rounded-xl bg-ink-900 px-3 text-sm font-semibold text-white transition hover:bg-go-500">
              <Plus className="size-4" aria-hidden /> Add
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

/* ---------- Add a custom shopping-list item ---------- */
export function CustomItemForm({ compact }: { compact?: boolean }) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState(1);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    cartService.addCustom(name.trim(), qty);
    setName('');
    setQty(1);
  };
  return (
    <form onSubmit={submit} className={cn('flex gap-2', compact ? 'flex-col' : 'flex-col sm:flex-row')}>
      <label className="sr-only" htmlFor={compact ? 'custom-item-c' : 'custom-item'}>Item you can’t find</label>
      <input
        id={compact ? 'custom-item-c' : 'custom-item'}
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. 2 big tubers of yam, Indomie onion chicken…"
        maxLength={80}
        className="field-input min-w-0 flex-1"
      />
      <div className="flex gap-2">
        <Qty value={qty} label="custom item" removable={false} onChange={(n) => setQty(Math.max(1, n))} />
        <button type="submit" disabled={name.trim().length < 2} className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-brand-700 disabled:opacity-50">
          <Plus className="size-4" aria-hidden /> Add to list
        </button>
      </div>
    </form>
  );
}

/* ---------- Basket (sidebar & drawer) ---------- */
export function CartPanel({ onNavigate }: { onNavigate?: () => void }) {
  const { items, subtotal, count, cart } = useCartSummary();
  const hasCustom = cart.custom.length > 0;
  const minFee = Math.min(...Object.values(marketDeliveryFees), MARKET_DEFAULT_DELIVERY_FEE);
  const belowMin = subtotal < MARKET_MIN_ORDER && !hasCustom;

  if (!items.length) {
    return (
      <div className="grid place-items-center px-6 py-12 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-go-50 text-go-600"><ShoppingBasket className="size-7" aria-hidden /></span>
        <p className="mt-4 font-display text-lg font-bold text-ink-900">Your basket is empty</p>
        <p className="mt-1 text-sm text-text-2">Add items from the aisles, or write anything you can’t find below.</p>
        <div className="mt-5 w-full text-left"><CustomItemForm compact /></div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto px-4">
        <AnimatePresence initial={false}>
          {cart.lines.map((l) => {
            const it = items.find((i) => i.productId === l.productId);
            if (!it) return null;
            return (
              <motion.li key={l.productId} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 py-3">
                <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-2xl">{it.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-900">{it.name}</p>
                  <p className="text-xs text-muted">{it.unit} · {naira(it.price)}</p>
                </div>
                <Qty size="sm" value={l.qty} label={it.name} onChange={(n) => cartService.setQty(l.productId, n)} />
              </motion.li>
            );
          })}
          {cart.custom.map((c) => (
            <motion.li key={c.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 py-3">
              <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><NotebookPen className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-900">{c.name}</p>
                <p className="text-xs text-brand-700">Priced when we confirm</p>
              </div>
              <Qty size="sm" value={c.qty} label={c.name} onChange={(n) => cartService.setCustomQty(c.id, n)} />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      <div className="border-t border-line bg-surface-2/50 p-4">
        <details className="group mb-3">
          <summary className="cursor-pointer list-none text-sm font-semibold text-brand-700 [&::-webkit-details-marker]:hidden">+ Add something not listed</summary>
          <div className="mt-3"><CustomItemForm compact /></div>
        </details>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between"><dt className="text-text-2">Items ({count})</dt><dd className="font-semibold tabular-nums">{naira(subtotal)}</dd></div>
          <div className="flex justify-between"><dt className="text-text-2">Delivery</dt><dd className="text-text-2">from {naira(minFee)}</dd></div>
          {hasCustom && <div className="flex justify-between"><dt className="text-text-2">Custom items</dt><dd className="text-brand-700">priced on confirmation</dd></div>}
        </dl>
        {belowMin && <p className="mt-3 rounded-xl bg-warn/10 px-3 py-2 text-xs font-medium text-ink-800">Minimum order is {naira(MARKET_MIN_ORDER)}. Add {naira(MARKET_MIN_ORDER - subtotal)} more.</p>}
        <ButtonLink
          to="/marketplace/checkout"
          onClick={(e) => { if (belowMin) e.preventDefault(); else onNavigate?.(); }}
          aria-disabled={belowMin || undefined}
          block
          size="lg"
          className={cn('mt-4', belowMin && 'pointer-events-none opacity-50')}
          iconRight={<ArrowRight className="size-5" aria-hidden />}
        >
          Checkout · {naira(subtotal)}
        </ButtonLink>
        <button type="button" onClick={() => cartService.clear()} className="mt-2 w-full py-1 text-xs font-semibold text-muted hover:text-crit">Empty basket</button>
      </div>
    </div>
  );
}

