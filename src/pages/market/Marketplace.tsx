import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bike, ClipboardList, PackageSearch, Search, ShoppingBasket, Truck, Wallet, X } from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { ButtonLink, Drawer, Reveal, SectionHeading, SmartImage } from '@/components/ui';
import { CartPanel, CustomItemForm, ProductCard } from '@/components/market/parts';
import { images, img } from '@/data/images';
import { MARKET_DEFAULT_DELIVERY_FEE, aisleTone, marketCategories, marketDeliveryFees, marketProducts, type MarketCategoryId } from '@/data/market';
import { useCartSummary } from '@/hooks/useMarket';
import { usePageMeta, useDebounced } from '@/hooks';
import { cn, naira } from '@/utils';

const steps = [
  { I: ShoppingBasket, t: 'Fill your basket', d: 'Pick from 150+ market items or type in anything else you need.' },
  { I: ClipboardList, t: 'Place your order', d: 'Add your name, phone and delivery address in Awka.' },
  { I: Wallet, t: 'Pay when confirmed', d: 'We confirm prices and send you the final total to pay.' },
  { I: Truck, t: 'Delivered to your door', d: 'We shop, pack and deliver. Track every step.' },
];

export default function MarketplacePage() {
  usePageMeta('Marketplace — groceries delivered in Awka', 'Order foodstuff, yam, rice, beverages, provisions and household items from Awka markets. Delivered to your lodge or home in Ifite, UNIZIK and across Awka.');
  const [cat, setCat] = useState<'all' | MarketCategoryId>('all');
  const [q, setQ] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const dq = useDebounced(q, 150);
  const { qtyOf, count, subtotal } = useCartSummary();

  const list = useMemo(() => {
    const term = dq.trim().toLowerCase();
    return marketProducts.filter((p) => (cat === 'all' || p.category === cat) && (!term || `${p.name} ${p.unit} ${p.category}`.toLowerCase().includes(term)));
  }, [cat, dq]);

  const goShop = (c: 'all' | MarketCategoryId) => {
    setCat(c);
    document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <PageHero
        eyebrow="DoorstepGo Marketplace"
        title={<>The market, <span className="text-gradient-go">delivered to your door.</span></>}
        subtitle="Foodstuff, yam, soup ingredients, beverages, provisions and household items — shopped fresh from Awka markets and delivered to your lodge or home."
        image={images.market[0].src}
        imageAlt={images.market[0].alt}
        actions={
          <>
            <ButtonLink to="#shop" size="lg" onClick={(e) => { e.preventDefault(); goShop('all'); }} iconRight={<ArrowRight className="size-5" aria-hidden />}>Start shopping</ButtonLink>
            <ButtonLink to="/marketplace/track" variant="glass" size="lg" iconLeft={<PackageSearch className="size-5" aria-hidden />}>Track my order</ButtonLink>
          </>
        }
        aside={
          <div className="relative mx-auto hidden h-[380px] w-full max-w-md lg:block">
            <div className="absolute top-0 right-0 h-64 w-64 overflow-hidden rounded-3xl border-4 border-white/10 shadow-lift">
              <SmartImage src={img(images.market[1].src, 600)} alt={images.market[1].alt} className="size-full" />
            </div>
            <div className="absolute bottom-0 left-0 h-56 w-56 overflow-hidden rounded-3xl border-4 border-white/10 shadow-lift">
              <SmartImage src={img(images.delivery[6].src, 600)} alt={images.delivery[6].alt} className="size-full" />
            </div>
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="absolute top-[46%] left-[38%] rounded-2xl bg-white px-4 py-3 text-ink-900 shadow-lift">
              <p className="text-xs font-semibold text-muted">Fresh today</p>
              <p className="flex items-center gap-2 font-display font-bold">🍅 🌶️ 🍠 🥬</p>
            </motion.div>
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8 }} className="absolute right-4 bottom-6 flex items-center gap-2 rounded-full bg-go-500 px-4 py-2 text-sm font-bold text-white shadow-glow-go">
              <Bike className="size-4" aria-hidden /> Delivery from {naira(Math.min(...Object.values(marketDeliveryFees), MARKET_DEFAULT_DELIVERY_FEE))}
            </motion.div>
          </div>
        }
      />

      {/* How it works */}
      <section className="relative z-10 container-x -mt-8 sm:-mt-10">
        <Reveal>
          <ol className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line shadow-lift sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ I, t, d }, i) => (
              <li key={t} className="flex gap-4 bg-white p-5 sm:p-6">
                <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-go-sheen text-white">
                  <I className="size-5" aria-hidden />
                  <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ink-900 text-[10px] font-bold">{i + 1}</span>
                </span>
                <div>
                  <p className="font-bold text-ink-900">{t}</p>
                  <p className="mt-0.5 text-sm text-text-2">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      {/* Aisles */}
      <section className="container-x pt-16 sm:pt-24">
        <SectionHeading eyebrow="Shop by aisle" title="Everything from the market." subtitle="From a paint of garri to a full month’s foodstuff — pick an aisle to start." />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {marketCategories.map((c, i) => (
            <Reveal key={c.id} delay={(i % 5) * 0.04}>
              <button type="button" onClick={() => goShop(c.id)} className={cn('group flex h-full w-full flex-col items-start rounded-2xl bg-gradient-to-br p-4 text-left ring-1 ring-line transition hover:-translate-y-1 hover:shadow-soft', aisleTone[c.id])}>
                <span aria-hidden className="text-4xl transition-transform group-hover:scale-110">{c.emoji}</span>
                <span className="mt-3 font-bold text-ink-900">{c.name}</span>
                <span className="mt-0.5 text-xs text-text-2">{c.blurb}</span>
                <span className="mt-2 text-xs font-semibold text-brand-700">{marketProducts.filter((p) => p.category === c.id).length} items →</span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Shop */}
      <section id="shop" className="container-x scroll-mt-20 py-16 sm:py-20">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <div className="sticky top-[72px] z-20 -mx-4 space-y-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted" aria-hidden />
                <input value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label="Search the marketplace" placeholder="Search rice, yam, Milo, palm oil…" className="field-input pl-10" />
                {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-2"><X className="size-4" /></button>}
              </div>
              <div role="radiogroup" aria-label="Aisle" className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
                {[{ id: 'all' as const, name: 'All', emoji: '🛒' }, ...marketCategories].map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} onClick={() => setCat(c.id)} className={cn('inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition', cat === c.id ? 'bg-ink-900 text-white' : 'bg-surface-2 text-text-2 hover:bg-line')}>
                    <span aria-hidden>{c.emoji}</span>{c.name}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-5 text-sm text-text-2" aria-live="polite">{list.length} item{list.length === 1 ? '' : 's'}{cat !== 'all' && ` in ${marketCategories.find((c) => c.id === cat)?.name}`}{dq && ` matching “${dq}”`}</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {list.map((p) => <ProductCard key={p.id} product={p} qty={qtyOf[p.id] ?? 0} />)}
              </AnimatePresence>
            </div>

            <div className={cn('mt-8 rounded-3xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-5 sm:p-6', !list.length && 'mt-4')}>
              <p className="font-display text-lg font-bold text-ink-900">{list.length ? 'Can’t find what you need?' : 'We don’t list that yet — but we can buy it.'}</p>
              <p className="mt-1 text-sm text-text-2">Write it on your shopping list. We’ll buy it at the market and confirm the price before you pay.</p>
              <div className="mt-4"><CustomItemForm /></div>
            </div>
          </div>

          {/* Desktop basket */}
          <aside aria-label="Your basket" className="sticky top-[88px] hidden h-[calc(100dvh-110px)] max-h-[760px] flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-soft lg:flex">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <p className="flex items-center gap-2 font-display text-lg font-bold"><ShoppingBasket className="size-5 text-go-500" aria-hidden />Your basket</p>
              {count > 0 && <span className="rounded-full bg-go-500 px-2.5 py-0.5 text-xs font-bold text-white">{count}</span>}
            </div>
            <div className="min-h-0 flex-1"><CartPanel /></div>
          </aside>
        </div>
      </section>

      {/* Track band */}
      <section className="container-x pb-16 sm:pb-24">
        <Reveal>
          <div className="noise relative isolate grid overflow-hidden rounded-[2rem] bg-ink-950 text-white shadow-lift lg:grid-cols-2">
            <div className="p-8 sm:p-12">
              <span className="eyebrow-dark">Already ordered?</span>
              <h2 className="font-headline mt-5 text-3xl text-balance sm:text-4xl">Follow your order from the market to your door.</h2>
              <p className="mt-3 max-w-md text-white/70">Enter your order reference to see if it’s confirmed, paid, being packed or on the way.</p>
              <ButtonLink to="/marketplace/track" size="lg" className="mt-8" iconRight={<ArrowRight className="size-5" aria-hidden />}>Track my order</ButtonLink>
            </div>
            <div className="relative min-h-60">
              <SmartImage src={img(images.market[2].src, 1000)} alt={images.market[2].alt} className="absolute inset-0" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent lg:bg-gradient-to-r" />
            </div>
          </div>
        </Reveal>
      </section>

      {/* Mobile basket bar */}
      <AnimatePresence>
        {count > 0 && (
          <motion.div initial={{ y: 100 }} animate={{ y: 0 }} exit={{ y: 100 }} className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
            <button type="button" onClick={() => setCartOpen(true)} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-ink-900 px-4 py-3.5 text-white shadow-lift">
              <span className="flex items-center gap-2 font-semibold"><span className="grid size-8 place-items-center rounded-full bg-go-500 text-sm font-bold">{count}</span>View basket</span>
              <span className="font-display text-lg font-bold tabular-nums">{naira(subtotal)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <Drawer open={cartOpen} onClose={() => setCartOpen(false)} title="Your basket">
        <CartPanel onNavigate={() => setCartOpen(false)} />
      </Drawer>
    </>
  );
}
