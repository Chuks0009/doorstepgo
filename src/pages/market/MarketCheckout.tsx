import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@/lib/router-compat';
import { ArrowLeft, Clock, Home, Landmark, Mail, MapPin, NotebookPen, Phone, ShieldCheck, ShoppingBasket, User } from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { Button, ButtonLink, EmptyState, Input, Select, Textarea } from '@/components/ui';
import { Qty } from '@/components/market/parts';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { findCity, DEFAULT_CITY } from '@/config/locations';
import { MARKET_MIN_ORDER, deliveryWindows, marketDeliveryFee } from '@/data/market';
import { useCartSummary } from '@/hooks/useMarket';
import { usePageMeta } from '@/hooks';
import { cartService, marketService } from '@/services/marketService';
import { naira } from '@/utils';
import { phone as phoneRule, email as emailRule } from '@/utils/validation';

const areas = findCity(DEFAULT_CITY)?.areas ?? [];

export default function MarketCheckout() {
  usePageMeta('Checkout — Marketplace');
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { items, subtotal, count, cart } = useCartSummary();

  const [f, setF] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
    areaId: '',
    address: '',
    landmark: '',
    deliveryWindow: deliveryWindows[0],
    notes: '',
  });
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const deliveryFee = marketDeliveryFee(f.areaId || undefined);
  const hasCustom = cart.custom.length > 0;

  if (!items.length) {
    return (
      <>
        <PageHero compact crumbs={[{ label: 'Marketplace', to: '/marketplace' }, { label: 'Checkout' }]} title="Checkout" />
        <div className="container-x py-16">
          <EmptyState icon="ShoppingBasket" title="Your basket is empty" body="Add some items from the marketplace first." action={<ButtonLink to="/marketplace">Go to the marketplace</ButtonLink>} />
        </div>
      </>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = {
      name: f.name.trim().length < 2 ? 'Enter your full name' : undefined,
      phone: !f.phone.trim() ? 'Enter your phone number' : phoneRule()(f.phone, {}),
      email: emailRule()(f.email, {}),
      areaId: !f.areaId ? 'Choose your area' : undefined,
      address: f.address.trim().length < 5 ? 'Enter your delivery address (lodge, room or house number, street)' : undefined,
      basket: subtotal < MARKET_MIN_ORDER && !hasCustom ? `Minimum order is ${naira(MARKET_MIN_ORDER)}` : undefined,
    };
    setErrors(next);
    const firstBad = Object.entries(next).find(([, v]) => v)?.[0];
    if (firstBad) {
      document.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus();
      return;
    }
    setBusy(true);
    const order = await marketService.create({
      cart,
      userId: user?.id,
      deliveryWindow: f.deliveryWindow,
      notes: f.notes.trim() || undefined,
      customer: { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim() || undefined, areaId: f.areaId, address: f.address.trim(), landmark: f.landmark.trim() || undefined },
    });
    toast({ title: 'Order placed!', body: order.reference, tone: 'success' });
    navigate(`/marketplace/track/${order.reference}?new=1`);
  };

  return (
    <>
      <PageHero compact crumbs={[{ label: 'Marketplace', to: '/marketplace' }, { label: 'Checkout' }]} eyebrow="Almost done" title="Where should we deliver?" subtitle="Tell us who you are and where to bring your order. We’ll confirm prices and send you the total before you pay." />

      <form onSubmit={submit} noValidate className="container-x grid items-start gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Link to="/marketplace" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-600"><ArrowLeft className="size-4" aria-hidden />Keep shopping</Link>

          <fieldset className="card p-5 sm:p-7">
            <legend className="sr-only">Your details</legend>
            <h2 className="font-display text-xl font-bold text-ink-900">Your details</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Input name="name" label="Full name" required autoComplete="name" value={f.name} onChange={set('name')} error={errors.name} icon={<User />} wrapperClassName="sm:col-span-2" />
              <Input name="phone" label="Phone number" required type="tel" inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" value={f.phone} onChange={set('phone')} error={errors.phone} hint="We’ll call or WhatsApp you to confirm." icon={<Phone />} />
              <Input name="email" label="Email" optional type="email" autoComplete="email" value={f.email} onChange={set('email')} error={errors.email} icon={<Mail />} />
            </div>
          </fieldset>

          <fieldset className="card p-5 sm:p-7">
            <legend className="sr-only">Delivery address</legend>
            <h2 className="font-display text-xl font-bold text-ink-900">Delivery address</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Select name="areaId" label="Area" required value={f.areaId} onChange={set('areaId')} error={errors.areaId} placeholder="Choose your area in Awka" options={areas.map((a) => ({ value: a.id, label: `${a.name} — delivery ${naira(marketDeliveryFee(a.id))}` }))} icon={<MapPin />} wrapperClassName="sm:col-span-2" />
              <Input name="address" label="Address" required autoComplete="street-address" placeholder="Lodge name, room number, street" value={f.address} onChange={set('address')} error={errors.address} icon={<Home />} wrapperClassName="sm:col-span-2" />
              <Input name="landmark" label="Nearest landmark" optional placeholder="e.g. opposite Miracle Junction pharmacy" value={f.landmark} onChange={set('landmark')} icon={<Landmark />} />
              <Select name="deliveryWindow" label="Delivery time" value={f.deliveryWindow} onChange={set('deliveryWindow')} options={deliveryWindows.map((w) => ({ value: w, label: w }))} icon={<Clock />} />
              <Textarea name="notes" label="Notes for our shopper" optional rows={3} placeholder="Brands you prefer, how ripe the plantain should be, substitutes if something is out…" value={f.notes} onChange={set('notes')} wrapperClassName="sm:col-span-2" />
            </div>
          </fieldset>
        </div>

        {/* Summary */}
        <aside aria-label="Order summary" className="card overflow-hidden lg:sticky lg:top-24">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <p className="flex items-center gap-2 font-display text-lg font-bold"><ShoppingBasket className="size-5 text-go-500" aria-hidden />Your order</p>
            <span className="text-sm text-muted">{count} item{count === 1 ? '' : 's'}</span>
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto px-5">
            {cart.lines.map((l) => {
              const it = items.find((i) => i.productId === l.productId);
              if (!it) return null;
              return (
                <li key={l.productId} className="flex items-center gap-3 py-3">
                  <span aria-hidden className="text-2xl">{it.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{it.name}</p>
                    <p className="text-xs text-muted">{it.unit} · {naira(it.price * it.qty)}</p>
                  </div>
                  <Qty size="sm" value={l.qty} label={it.name} onChange={(n) => cartService.setQty(l.productId, n)} />
                </li>
              );
            })}
            {cart.custom.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <NotebookPen className="size-5 text-brand-600" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className="text-xs text-brand-700">Priced on confirmation</p>
                </div>
                <Qty size="sm" value={c.qty} label={c.name} onChange={(n) => cartService.setCustomQty(c.id, n)} />
              </li>
            ))}
          </ul>
          <div className="space-y-2 border-t border-line bg-surface-2/50 p-5 text-sm">
            <div className="flex justify-between"><span className="text-text-2">Items</span><span className="font-semibold tabular-nums">{naira(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-text-2">Delivery</span><span className="font-semibold tabular-nums">{f.areaId ? naira(deliveryFee) : 'Choose area'}</span></div>
            {hasCustom && <div className="flex justify-between"><span className="text-text-2">Custom items</span><span className="text-brand-700">added on confirmation</span></div>}
            <div className="flex items-end justify-between border-t border-line pt-3">
              <span className="font-semibold">Estimated total</span>
              <span className="font-display text-2xl font-extrabold tabular-nums">{naira(subtotal + (f.areaId ? deliveryFee : 0))}</span>
            </div>
            {errors.basket && <p role="alert" className="rounded-xl bg-crit/10 px-3 py-2 text-xs font-semibold text-crit">{errors.basket}</p>}
            <Button type="submit" size="lg" block loading={busy} className="mt-3">Place order</Button>
            <p className="flex gap-2 pt-1 text-xs text-muted"><ShieldCheck className="size-4 shrink-0 text-ok" aria-hidden />You don’t pay now. We confirm prices first, then send you the final total to pay before delivery.</p>
          </div>
        </aside>
      </form>
    </>
  );
}
