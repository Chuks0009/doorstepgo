import { Link } from '@/lib/router-compat';
import { ChevronRight, ShoppingBasket } from 'lucide-react';
import { ButtonLink, EmptyState, StatusBadge } from '@/components/ui';
import { DashPageHeader } from '@/components/dashboard/DashPageHeader';
import { useAuth } from '@/context/AuthContext';
import { marketStageIndex, marketStages } from '@/data/market';
import { useMarketOrders } from '@/hooks/useMarket';
import { usePageMeta } from '@/hooks';
import { cn, formatDateTime, naira } from '@/utils';

export default function DashMarketOrders() {
  usePageMeta('My market orders');
  const { user } = useAuth();
  const orders = useMarketOrders()
    .filter((o) => o.userId === user?.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="mx-auto max-w-5xl">
      <DashPageHeader
        eyebrow="Marketplace"
        title="My market orders"
        subtitle="Groceries and provisions you’ve ordered. Tap an order to see where it is."
        actions={<ButtonLink to="/marketplace" iconLeft={<ShoppingBasket className="size-4" aria-hidden />}>Shop the market</ButtonLink>}
      />

      {!orders.length ? (
        <EmptyState icon="ShoppingBasket" title="No market orders yet" body="Order foodstuff, drinks and provisions and we’ll deliver them to your door." action={<ButtonLink to="/marketplace">Start shopping</ButtonLink>} />
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => {
            const idx = marketStageIndex(o.status);
            const pct = o.status === 'cancelled' ? 0 : ((idx + 1) / marketStages.length) * 100;
            const preview = o.items.slice(0, 5).map((i) => i.emoji).join(' ');
            return (
              <li key={o.id}>
                <Link to={`/marketplace/track/${o.reference}`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-soft sm:p-5">
                  <span aria-hidden className="hidden w-28 shrink-0 text-2xl sm:block">{preview}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={o.status} />
                      <span className="font-mono text-xs text-muted">{o.reference}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-text-2">{o.items.reduce((s, i) => s + i.qty, 0)} items · placed {formatDateTime(o.createdAt)}</p>
                    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                      <div className={cn('h-full rounded-full', o.status === 'delivered' ? 'bg-ok' : 'bg-go-500')} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold tabular-nums">{naira(o.total)}</p>
                    <p className="text-xs text-muted">{o.paid ? 'Paid' : o.status === 'cancelled' ? '—' : 'Not paid'}</p>
                  </div>
                  <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
