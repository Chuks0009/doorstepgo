import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCheck, Copy, Inbox, Mail, MessageSquareWarning, Phone, Send } from 'lucide-react';
import { Avatar, Button, EmptyState, StatusBadge } from '@/components/ui';
import { AdminHeader, ChipGroup, MiniSelect, SearchField, ToolBtn } from '@/components/admin/kit';
import { telHref } from '@/components/admin/data';
import { useComplaints, useMessages } from '@/hooks/useData';
import { useMediaQuery, usePageMeta } from '@/hooks';
import { useToast } from '@/context/ToastContext';
import { supportService, type SupportReply } from '@/services/api';
import { site } from '@/config/site';
import { cn, formatDateTime, timeAgo, titleCase } from '@/utils';

interface Ticket { id: string; kind: 'message' | 'complaint'; ref: string; name: string; email?: string; phone?: string; subject: string; category: string; body: string; createdAt: string; status: 'open' | 'resolved'; bookingRef?: string; userId?: string; replies: SupportReply[] }

const TEMPLATES = [
  { label: 'Acknowledge', body: 'Thanks for reaching out — we have received your message and a member of our operations team is looking into it now.' },
  { label: 'Refund', body: 'We have approved a refund for this booking. It will reach you through the same method you paid with — our team will confirm once it has been sent.' },
  { label: 'Need details', body: 'Could you share your booking reference and the approximate time of the trip so we can investigate?' },
];

export default function SupportPage() {
  usePageMeta('Support inbox');
  const messages = useMessages();
  const complaints = useComplaints();
  const toast = useToast();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [status, setStatus] = useState<'open' | 'resolved' | 'all'>('open');
  const [type, setType] = useState('all');
  const [category, setCategory] = useState('all');
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const tickets = useMemo<Ticket[]>(
    () =>
      [
        ...messages.map((m): Ticket => ({ id: m.id, kind: 'message', ref: m.reference, name: m.name, email: m.email, phone: m.phone, subject: m.subject, category: m.category, body: m.message, createdAt: m.createdAt, status: m.status, userId: m.userId, replies: m.replies ?? [] })),
        ...complaints.map((c): Ticket => ({ id: c.id, kind: 'complaint', ref: c.reference, name: 'Signed-in customer', subject: `Complaint about ${c.bookingReference}`, category: c.category, body: c.details, createdAt: c.createdAt, status: c.status, bookingRef: c.bookingReference, userId: c.userId, replies: c.replies ?? [] })),
      ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [messages, complaints],
  );
  const categories = [...new Set(tickets.map((t) => t.category))].sort();
  const list = tickets.filter((t) => (status === 'all' || t.status === status) && (type === 'all' || t.kind === type) && (category === 'all' || t.category === category) && (!q.trim() || [t.name, t.subject, t.body, t.ref, t.email].join(' ').toLowerCase().includes(q.trim().toLowerCase())));
  useEffect(() => {
    if (wide && !selId && list[0]) setSelId(list[0].id);
  }, [wide, selId, list]);
  const sel = tickets.find((t) => t.id === selId) ?? null;
  useEffect(() => setDraft(''), [selId]);

  const resolve = (t: Ticket) => {
    if (t.kind === 'message') supportService.resolve(t.id);
    else supportService.resolveComplaint(t.id);
    toast({ title: 'Ticket resolved', body: t.ref });
  };
  const send = (andResolve: boolean) => {
    if (!sel || !draft.trim()) return;
    const res = supportService.reply(sel.kind, sel.id, draft.trim(), andResolve);
    setDraft('');
    if (!res) return;
    toast(res.delivered
      ? { title: andResolve ? 'Reply sent & resolved' : 'Reply sent', body: `The customer will see it in their ${site.name} notifications.` }
      : { title: 'Reply saved', body: sel.email ? 'This sender has no account — use the Email button to reach them.' : 'This sender has no account to notify.', tone: 'info' });
  };

  const openCount = tickets.filter((t) => t.status === 'open').length;
  const showList = wide || !sel;
  const showDetail = wide || !!sel;

  return (
    <div className="mx-auto max-w-[1440px]">
      <AdminHeader
        eyebrow="Customer care"
        title="Support inbox"
        description="Contact-form messages and booking complaints, updated live. Replies reach signed-in customers as notifications; email anyone else directly."
      />

      {!tickets.length ? (
        <EmptyState icon="Inbox" title="Inbox zero" body="No contact messages or complaints yet. New ones from the contact form or customer bookings appear here instantly." />
      ) : (
        <div className="grid overflow-hidden rounded-2xl border border-line bg-white lg:h-[calc(100dvh-230px)] lg:min-h-[600px] lg:grid-cols-[380px_minmax(0,1fr)]">
          {showList && (
            <aside aria-label="Tickets" className="flex min-h-0 flex-col border-line lg:border-r">
              <div className="space-y-2.5 border-b border-line p-3">
                <SearchField value={q} onChange={setQ} placeholder="Search tickets…" label="Search tickets" />
                <ChipGroup label="Status" value={status} onChange={setStatus} options={[{ value: 'open', label: 'Open', count: openCount }, { value: 'resolved', label: 'Resolved', count: tickets.length - openCount }, { value: 'all', label: 'All', count: tickets.length }]} />
                <div className="grid grid-cols-2 gap-2">
                  <MiniSelect label="Type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: 'all', label: 'All types' }, { value: 'message', label: 'Messages' }, { value: 'complaint', label: 'Complaints' }]} />
                  <MiniSelect label="Category" value={category} onChange={(e) => setCategory(e.target.value)} options={[{ value: 'all', label: 'All categories' }, ...categories.map((c) => ({ value: c, label: c }))]} />
                </div>
              </div>
              <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto" role="listbox" aria-label="Tickets">
                {list.map((t) => (
                  <li key={t.id} role="option" aria-selected={t.id === selId}>
                    <button type="button" onClick={() => setSelId(t.id)} className={cn('relative flex w-full gap-3 px-4 py-3 text-left transition', t.id === selId ? 'bg-brand-50' : 'hover:bg-surface-2/60')}>
                      {t.id === selId && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-brand-600" />}
                      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', t.kind === 'complaint' ? 'bg-crit-bg text-crit' : 'bg-brand-50 text-brand-700')}>{t.kind === 'complaint' ? <MessageSquareWarning className="size-4" aria-hidden /> : <Mail className="size-4" aria-hidden />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className={cn('truncate text-sm text-ink-900', t.status === 'open' ? 'font-bold' : 'font-medium')}>{t.subject}</span>
                          <span className="ml-auto shrink-0 text-[11px] text-muted">{timeAgo(t.createdAt)}</span>
                        </span>
                        <span className="block truncate text-xs text-text-2">{t.name} · {t.body}</span>
                        <span className="mt-1.5 flex items-center gap-2"><StatusBadge status={t.status} /><span className="truncate text-[11px] text-muted">{t.category}</span>{t.replies.length > 0 && <span className="ml-auto text-[11px] text-muted">{t.replies.length} repl{t.replies.length === 1 ? 'y' : 'ies'}</span>}</span>
                      </span>
                    </button>
                  </li>
                ))}
                {!list.length && <li className="grid place-items-center px-6 py-16 text-center text-sm text-muted"><Inbox className="mb-2 size-5" aria-hidden />Nothing here — all caught up.</li>}
              </ul>
            </aside>
          )}

          {showDetail && (
            <section aria-label="Ticket detail" className="flex min-h-0 flex-col">
              {sel ? (
                <>
                  <div className="border-b border-line px-4 py-3 sm:px-6">
                    <div className="flex flex-wrap items-center gap-2">
                      {!wide && <ToolBtn label="Back to tickets" onClick={() => setSelId(null)} className="px-2"><ArrowLeft /></ToolBtn>}
                      <h2 className="min-w-0 font-display text-lg font-bold text-ink-900">{sel.subject}</h2>
                      <StatusBadge status={sel.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span className="font-mono">{sel.ref}</span>·<span>{titleCase(sel.kind)}</span>·<span>{sel.category}</span>{sel.bookingRef && <>·<span className="font-mono">{sel.bookingRef}</span></>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="brand" className="h-9" disabled={sel.status === 'resolved'} iconLeft={<CheckCheck className="size-4" />} onClick={() => resolve(sel)}>{sel.status === 'resolved' ? 'Resolved' : 'Resolve'}</Button>
                      <ToolBtn onClick={() => { void navigator.clipboard?.writeText(sel.ref); toast({ title: 'Ticket ID copied', body: sel.ref, tone: 'info' }); }}><Copy /> Copy ID</ToolBtn>
                      {sel.email && <a className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] font-semibold text-text-2 hover:border-brand-300 hover:text-ink-900" href={`mailto:${sel.email}?subject=${encodeURIComponent(`Re: ${sel.subject} [${sel.ref}]`)}`}><Mail className="size-4" aria-hidden />Email</a>}
                      {sel.phone && <a className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong px-3 text-[13px] font-semibold text-text-2 hover:border-brand-300 hover:text-ink-900" href={telHref(sel.phone)}><Phone className="size-4" aria-hidden />Call</a>}
                    </div>
                  </div>

                  <ol className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-surface-2/30 px-4 py-5 sm:px-6" aria-label="Conversation">
                    <li className="flex gap-3">
                      <Avatar name={sel.name} size={34} />
                      <div className="max-w-[640px] min-w-0 flex-1 rounded-2xl rounded-tl-md border border-line bg-white p-4">
                        <p className="text-sm font-semibold text-ink-900">{sel.name} {sel.email && <span className="font-normal text-muted">&lt;{sel.email}&gt;</span>}</p>
                        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-text">{sel.body}</p>
                        <p className="mt-2 text-[11px] text-muted">{formatDateTime(sel.createdAt)}</p>
                      </div>
                    </li>
                    {sel.replies.map((r, i) => (
                      <li key={i} className="flex flex-row-reverse gap-3">
                        <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-ink-900 font-display text-xs font-bold text-white">{r.author.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
                        <div className="max-w-[640px] min-w-0 rounded-2xl rounded-tr-md bg-brand-600 p-4 text-white">
                          <p className="text-sm leading-relaxed whitespace-pre-line">{r.body}</p>
                          <p className="mt-2 text-[11px] text-white/70">{r.author} · {formatDateTime(r.at)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <form className="border-t border-line p-3 sm:p-4" onSubmit={(e) => { e.preventDefault(); send(false); }}>
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {TEMPLATES.map((t) => <button key={t.label} type="button" onClick={() => setDraft(t.body)} className="h-7 rounded-full border border-line-strong px-2.5 text-[11px] font-semibold text-text-2 hover:border-brand-300 hover:text-brand-700">{t.label}</button>)}
                    </div>
                    <label htmlFor="reply" className="sr-only">Reply to {sel.name}</label>
                    <textarea
                      id="reply"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send(false); } }}
                      rows={3}
                      placeholder={`Reply as ${site.name} support… (Ctrl+Enter to send)`}
                      className="w-full resize-y rounded-xl border border-line-strong p-3 text-sm outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                      <span className="mr-auto text-[11px] text-muted">{sel.userId ? 'Delivered as an in-app notification.' : 'Guest sender — saved on the ticket only. Use Email to reply.'}</span>
                      <ToolBtn disabled={!draft.trim() || sel.status === 'resolved'} onClick={() => send(true)}>Send & resolve</ToolBtn>
                      <Button type="submit" size="sm" variant="brand" className="h-9" disabled={!draft.trim()} iconLeft={<Send className="size-4" />}>Send reply</Button>
                    </div>
                  </form>
                </>
              ) : (
                <div className="grid flex-1 place-items-center p-10 text-sm text-muted">Select a ticket.</div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
