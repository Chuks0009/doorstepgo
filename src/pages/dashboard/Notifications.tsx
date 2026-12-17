import { useMemo, useState } from 'react';
import { useNavigate } from '@/lib/router-compat';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, BellRing, CheckCheck, ChevronRight, Mail, MessageCircle, MonitorSmartphone, Smartphone, Trash2, MessageSquareText, type LucideIcon } from 'lucide-react';
import { Badge, Button, EmptyState, Tabs, Toggle } from '@/components/ui';
import { DashPageHeader } from '@/components/dashboard/DashPageHeader';
import { ConfirmDialog, Panel, notifGroupFor, notifMeta, type NotifGroup } from '@/components/dashboard/shared';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { usePageMeta } from '@/hooks';
import { useNotifications } from '@/hooks/useData';
import { authService, notificationService } from '@/services/api';
import type { AppNotification, NotificationChannel, User } from '@/types';
import { cn, formatDate, timeAgo } from '@/utils';

type Filter = 'all' | 'unread' | 'rides' | 'deliveries' | 'payments' | 'promotions';

const channelMeta: Record<NotificationChannel, { label: string; icon: LucideIcon; status: string; pref?: keyof User['preferences'] }> = {
  in_app: { label: 'In-app', icon: MonitorSmartphone, status: 'Instant, on every device you sign in on' },
  email: { label: 'Email', icon: Mail, status: 'Coming soon', pref: 'email' },
  sms: { label: 'SMS', icon: MessageSquareText, status: 'Coming soon', pref: 'sms' },
  push: { label: 'Push', icon: Smartphone, status: 'Coming soon', pref: 'push' },
  whatsapp: { label: 'WhatsApp', icon: MessageCircle, status: 'Coming soon', pref: 'whatsapp' },
};

const isToday = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

export default function NotificationsPage() {
  usePageMeta('Notifications');
  const notifications = useNotifications();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: notifications.length, unread: 0, rides: 0, deliveries: 0, payments: 0, promotions: 0 };
    notifications.forEach((n) => {
      if (!n.read) c.unread++;
      const g = notifGroupFor(n.type, n.reference);
      if (g in c) c[g as Filter]++;
    });
    return c;
  }, [notifications]);

  const visible = useMemo(() => notifications.filter((n) => filter === 'all' || (filter === 'unread' ? !n.read : notifGroupFor(n.type, n.reference) === (filter as NotifGroup))), [notifications, filter]);
  const groups = [
    { label: 'Today', items: visible.filter((n) => isToday(n.createdAt)) },
    { label: 'Earlier', items: visible.filter((n) => !isToday(n.createdAt)) },
  ].filter((g) => g.items.length);

  const open = (n: AppNotification) => {
    if (!n.read) notificationService.markRead(n.id);
    if (n.link) navigate(n.link);
  };

  const setPref = (key: keyof User['preferences'], value: boolean) => {
    if (!user) return;
    authService.updateProfile({ preferences: { ...user.preferences, [key]: value } });
    toast({ title: 'Preferences saved', body: `${key === 'marketing' ? 'Offers & promotions' : channelMeta[key as NotificationChannel]?.label ?? key} ${value ? 'on' : 'off'}.` });
  };

  return (
    <div>
      <DashPageHeader
        title="Notifications"
        subtitle="Trip, delivery and payment updates in one place."
        actions={
          <>
            <Button variant="outline" iconLeft={<CheckCheck className="size-4" />} disabled={!counts.unread} onClick={() => { notificationService.markAllRead(); toast({ title: 'All caught up', body: 'Every notification is marked as read.' }); }}>Mark all read</Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2" aria-label="Notification centre">
          <Tabs<Filter>
            className="px-2 sm:px-4"
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: 'all', label: 'All', count: counts.all },
              { value: 'unread', label: 'Unread', count: counts.unread },
              { value: 'rides', label: 'Rides', count: counts.rides },
              { value: 'deliveries', label: 'Deliveries', count: counts.deliveries },
              { value: 'payments', label: 'Payments', count: counts.payments },
              { value: 'promotions', label: 'Promotions', count: counts.promotions },
            ]}
          />
          {groups.length === 0 ? (
            <div className="p-5">
              <EmptyState icon="Bell" title={filter === 'unread' ? 'You are all caught up' : 'No notifications here'} body="Updates about your rides, deliveries and payments will appear here." />
            </div>
          ) : (
            <div className="pb-2">
              {groups.map((g) => (
                <div key={g.label}>
                  <h2 className="px-5 pt-4 pb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase sm:px-6">{g.label}</h2>
                  <ul>
                    <AnimatePresence initial={false}>
                      {g.items.map((n) => {
                        const m = notifMeta[n.type] ?? notifMeta.system;
                        return (
                          <motion.li key={n.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40, height: 0 }} transition={{ duration: 0.25 }} className="group relative">
                            {!n.read && <span aria-hidden className="absolute top-0 bottom-0 left-0 w-1 rounded-r-full bg-go-500" />}
                            <div className={cn('mx-2 flex gap-3 rounded-2xl px-3 py-3.5 transition sm:mx-3', !n.read ? 'bg-go-50/40 hover:bg-go-50/80' : 'hover:bg-surface-2/60')}>
                              <span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl', m.tone)}><m.icon className="size-5" aria-hidden /></span>
                              <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                                <span className="flex flex-wrap items-center gap-x-2">
                                  <span className={cn('text-[15px]', n.read ? 'font-medium text-text' : 'font-bold text-ink-900')}>{n.title}</span>
                                  {!n.read && <span className="sr-only">(unread)</span>}
                                  <span className="text-xs text-muted">{timeAgo(n.createdAt)}</span>
                                </span>
                                <span className="mt-0.5 block text-sm text-text-2">{n.body}</span>
                                <span className="mt-2 flex flex-wrap items-center gap-1.5">
                                  {n.channels.map((c) => {
                                    const cm = channelMeta[c];
                                    return <span key={c} className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-text-2 ring-1 ring-line"><cm.icon className="size-3" aria-hidden />{cm.label}</span>;
                                  })}
                                  {n.reference && <span className="font-mono text-[11px] text-muted">{n.reference}</span>}
                                  {n.link && <span className="inline-flex items-center text-xs font-semibold text-brand-700">View <ChevronRight className="size-3" aria-hidden /></span>}
                                </span>
                              </button>
                              <div className="flex shrink-0 flex-col gap-1 sm:flex-row sm:items-start">
                                {!n.read && (
                                  <button type="button" onClick={() => notificationService.markRead(n.id)} className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-white hover:text-ok" aria-label={`Mark “${n.title}” as read`} title="Mark as read">
                                    <CheckCheck className="size-4" />
                                  </button>
                                )}
                                <button type="button" onClick={() => notificationService.remove(n.id)} className="grid size-9 place-items-center rounded-xl text-muted transition hover:bg-white hover:text-crit sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100" aria-label={`Delete “${n.title}”`} title="Delete">
                                  <Trash2 className="size-4" />
                                </button>
                              </div>
                            </div>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>
                </div>
              ))}
              <div className="flex justify-center px-5 pt-3 pb-2">
                <Button variant="ghost" size="sm" iconLeft={<BellOff className="size-4" />} onClick={() => setConfirmClear(true)}>Clear all notifications</Button>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <Panel title="How you hear from us" subtitle="Choose your channels" icon={<BellRing />}>
            {user && (
              <div className="divide-y divide-line">
                <Toggle label="Push notifications" description="Driver arrival and live trip updates" checked={user.preferences.push} onChange={(v) => setPref('push', v)} />
                <Toggle label="SMS" description="Booking confirmations and delivery codes" checked={user.preferences.sms} onChange={(v) => setPref('sms', v)} />
                <Toggle label="Email" description="Receipts and weekly summaries" checked={user.preferences.email} onChange={(v) => setPref('email', v)} />
                <Toggle label="WhatsApp" description="Trip updates and support chat" checked={user.preferences.whatsapp} onChange={(v) => setPref('whatsapp', v)} />
                <Toggle label="Offers & promotions" description="Discounts, promo codes and news" checked={user.preferences.marketing} onChange={(v) => setPref('marketing', v)} />
              </div>
            )}
            <p className="mt-3 text-xs text-muted">Essential safety and payment messages are always sent in-app.</p>
          </Panel>

          <Panel title="Delivery channels" subtitle="Where real integrations plug in">
            <ul className="space-y-2">
              {(Object.keys(channelMeta) as NotificationChannel[]).map((c) => {
                const cm = channelMeta[c];
                const on = c === 'in_app' || (cm.pref && user?.preferences[cm.pref]);
                return (
                  <li key={c} className="flex items-center gap-3 rounded-xl bg-surface-2/60 px-3 py-2.5">
                    <span className={cn('grid size-9 place-items-center rounded-xl', on ? 'bg-white text-ink-900 shadow-soft' : 'bg-transparent text-muted')}><cm.icon className="size-4" aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink-900">{cm.label}</p>
                      <p className="text-xs text-muted">{cm.status}</p>
                    </div>
                    <Badge tone={c === 'in_app' ? 'ok' : on ? 'brand' : 'neutral'}>{c === 'in_app' ? 'Active' : on ? 'Opted in' : 'Off'}</Badge>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-muted">Notifications are delivered in-app today. Email, SMS, push and WhatsApp are on the way — your choices above are saved and will apply as each channel goes live.</p>
          </Panel>

          <p className="px-1 text-xs text-muted">Last update {notifications[0] ? `${timeAgo(notifications[0].createdAt)} · ${formatDate(notifications[0].createdAt)}` : '—'}</p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => { notificationService.clear(); setConfirmClear(false); toast({ title: 'Notifications cleared' }); }}
        title="Clear all notifications?"
        body="This permanently removes every notification from your account. Your bookings and payments are not affected."
        confirmLabel="Clear all"
        danger
      />
    </div>
  );
}
