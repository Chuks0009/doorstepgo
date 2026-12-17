import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { Ellipsis, Pencil, Phone, Plus, UserCheck, UserX, Users } from 'lucide-react';
import type { Driver } from '@/types';
import { Avatar, Button, Drawer, EmptyState, Input, Modal, Select, StatusBadge } from '@/components/ui';
import { AdminHeader, ChipGroup, DrawerSection, Kv, Menu, MiniSelect, SearchField, SortTh, Th, ToolBtn, tableCls, type SortDir } from '@/components/admin/kit';
import { StackedBars } from '@/components/admin/charts';
import { SERIES, activeJobs, fmtInt, riderStatus, riderWeekly, seriesColor, telHref, type RiderStatus, type SeriesKey } from '@/components/admin/data';
import { useBookings, useDeliveries, useDrivers } from '@/hooks/useData';
import { useForm, usePageMeta } from '@/hooks';
import { useToast } from '@/context/ToastContext';
import { DEFAULT_CITY, findArea, findCity } from '@/config/locations';
import { driverService } from '@/services/api';
import { addDays, cn, formatDate, todayISO } from '@/utils';
import { phone, required } from '@/utils/validation';

const STATUS_META: Record<RiderStatus, { label: string; cls: string; dot: string }> = {
  available: { label: 'Available', cls: 'bg-ok-bg text-ok ring-emerald-100', dot: 'bg-ok' },
  on_trip: { label: 'On trip', cls: 'bg-go-50 text-go-700 ring-go-100', dot: 'bg-go-500' },
  offline: { label: 'Offline', cls: 'bg-surface-2 text-text-2 ring-line', dot: 'bg-muted' },
};

type SortKey = 'name' | 'completed' | 'active';
const areaOptions = (findCity(DEFAULT_CITY)?.areas ?? []).map((a) => ({ value: a.id, label: a.name }));

export default function FleetPage() {
  usePageMeta('Riders & fleet');
  const bookings = useBookings();
  const deliveries = useDeliveries();
  const drivers = useDrivers();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [st, setSt] = useState<'all' | RiderStatus | 'inactive'>('all');
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'name', dir: 'asc' });
  const [selId, setSelId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Driver | 'new' | null>(null);
  const close = useCallback(() => setSelId(null), []);

  const rows = useMemo(
    () =>
      drivers.map((d) => ({
        d,
        status: riderStatus(d, bookings, deliveries),
        active: activeJobs(d, bookings, deliveries),
        completed: bookings.filter((b) => b.driver?.id === d.id && b.status === 'completed').length + deliveries.filter((x) => x.rider?.id === d.id && x.stage === 'delivered').length,
      })),
    [drivers, bookings, deliveries],
  );
  const filtered = rows
    .filter((r) => (st === 'inactive' ? r.d.active === false : r.d.active !== false && (st === 'all' || r.status === st)))
    .filter((r) => (kind === 'all' || r.d.kind === kind) && (!q.trim() || [r.d.name, r.d.plate, r.d.vehicle, r.d.phone].join(' ').toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => {
      const x = sort.key === 'name' ? a.d.name : a[sort.key];
      const y = sort.key === 'name' ? b.d.name : b[sort.key];
      const res = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return sort.dir === 'asc' ? res : -res;
    });
  const onSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));

  const activeRows = rows.filter((r) => r.d.active !== false);
  const count = (s: RiderStatus) => activeRows.filter((r) => r.status === s).length;
  const setAvailability = (d: Driver, s: 'available' | 'offline') => {
    driverService.update(d.id, { status: s });
    toast({ title: `${d.name} is now ${STATUS_META[s].label.toLowerCase()}`, tone: 'info' });
  };
  const setActive = (d: Driver, active: boolean) => {
    driverService.update(d.id, { active, status: active ? d.status : 'offline' });
    toast({ title: active ? `${d.name} reactivated` : `${d.name} deactivated`, body: active ? undefined : 'They can no longer be assigned to jobs.', tone: 'info' });
  };

  const sel = rows.find((r) => r.d.id === selId) ?? null;

  return (
    <div className="mx-auto max-w-[1440px]">
      <AdminHeader
        eyebrow="Supply"
        title="Riders & fleet"
        description="Everyone who can be assigned to rides and deliveries. Availability updates instantly for every admin."
        actions={<ToolBtn onClick={() => setEditing('new')}><Plus /> Add rider</ToolBtn>}
      >
        <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { l: 'Active riders', v: activeRows.length, i: <Users className="size-4" /> },
            { l: 'Available', v: count('available'), dot: 'bg-ok' },
            { l: 'On trip', v: count('on_trip'), dot: 'bg-go-500' },
            { l: 'Offline', v: count('offline'), dot: 'bg-muted' },
          ].map((k) => (
            <div key={k.l} className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3 py-2">
              {k.i ? <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-700">{k.i}</span> : <span aria-hidden className={cn('ml-1 size-2.5 rounded-full', k.dot)} />}
              <div><dt className="text-[11px] font-semibold text-muted">{k.l}</dt><dd className="font-display text-lg leading-tight font-bold text-ink-900 tabular-nums">{k.v}</dd></div>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <SearchField className="lg:w-72" value={q} onChange={setQ} placeholder="Search name, plate, vehicle…" label="Search riders" />
          <MiniSelect label="Service" value={kind} onChange={(e) => setKind(e.target.value)} options={[{ value: 'all', label: 'All services' }, ...SERIES.map((s) => ({ value: s.key, label: s.label }))]} />
          <div className="lg:ml-auto">
            <ChipGroup label="Availability" value={st} onChange={setSt} options={[{ value: 'all', label: 'All' }, { value: 'available', label: 'Available', count: count('available') }, { value: 'on_trip', label: 'On trip', count: count('on_trip') }, { value: 'offline', label: 'Offline', count: count('offline') }, { value: 'inactive', label: 'Inactive', count: rows.length - activeRows.length }]} />
          </div>
        </div>
      </AdminHeader>

      {drivers.length === 0 ? (
        <EmptyState icon="Users" title="No riders yet" body="Add your riders and drivers so you can assign them to bookings and deliveries." action={<Button onClick={() => setEditing('new')} iconLeft={<Plus className="size-4" />}>Add your first rider</Button>} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <div className={tableCls.wrap}>
            <table className={cn(tableCls.table, 'min-w-[860px]')}>
              <thead className={tableCls.head}>
                <tr>
                  <SortTh k="name" sort={sort} onSort={onSort} className="pl-4">Rider</SortTh>
                  <Th>Vehicle</Th>
                  <Th>Base area</Th>
                  <SortTh k="active" sort={sort} onSort={onSort} align="right">Active jobs</SortTh>
                  <SortTh k="completed" sort={sort} onSort={onSort} align="right">Completed</SortTh>
                  <Th>Status</Th>
                  <Th className="pr-4"><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(({ d, status, active, completed }) => (
                  <tr key={d.id} className={cn(tableCls.row, 'cursor-pointer', d.active === false && 'opacity-60')} onClick={() => setSelId(d.id)}>
                    <td className="py-2.5 pr-3 pl-4">
                      <div className="flex items-center gap-2.5">
                        <span className="relative">
                          <Avatar src={d.avatar} name={d.name} size={34} />
                          <span aria-hidden className={cn('absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-white', STATUS_META[status].dot)} />
                        </span>
                        <div className="min-w-0">
                          <button type="button" onClick={(e) => { e.stopPropagation(); setSelId(d.id); }} className="block truncate font-semibold text-ink-900 hover:text-brand-700">{d.name}</button>
                          <p className="text-xs text-muted">{d.phone}</p>
                        </div>
                      </div>
                    </td>
                    <td className={tableCls.td}>
                      <p className="flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: seriesColor[(d.kind ?? 'motorcycle') as SeriesKey] }} /><span className="max-w-44 truncate">{d.vehicle || '—'}</span></p>
                      <p className="font-mono text-[11px] text-muted">{d.plate}</p>
                    </td>
                    <td className={tableCls.td}>{d.areaId ? findArea(DEFAULT_CITY, d.areaId)?.name ?? '—' : '—'}</td>
                    <td className={cn(tableCls.td, 'text-right tabular-nums')}>{active}</td>
                    <td className={cn(tableCls.td, 'text-right tabular-nums')}>{fmtInt(completed)}</td>
                    <td className={tableCls.td}>
                      {d.active === false ? <span className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-text-2 ring-1 ring-line ring-inset">Inactive</span> : <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', STATUS_META[status].cls)}><span aria-hidden className={cn('size-1.5 rounded-full', STATUS_META[status].dot)} />{STATUS_META[status].label}</span>}
                    </td>
                    <td className="py-2.5 pr-4" onClick={(e) => e.stopPropagation()}>
                      <Menu
                        label={`Actions for ${d.name}`}
                        trigger={<Ellipsis className="size-4" />}
                        items={[
                          { label: 'Open profile', onSelect: () => setSelId(d.id) },
                          { label: 'Edit details', onSelect: () => setEditing(d) },
                          ...(d.active !== false && status !== 'on_trip' ? [{ label: status === 'available' ? 'Set offline' : 'Set available', onSelect: () => setAvailability(d, status === 'available' ? 'offline' : 'available') }] : []),
                          d.active === false ? { label: 'Reactivate', onSelect: () => setActive(d, true) } : { label: 'Deactivate', danger: true, onSelect: () => setActive(d, false) },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
                {!filtered.length && <tr><td colSpan={7} className="px-4 py-14 text-center text-sm text-muted">No riders match.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Drawer open={!!sel} onClose={close} title={sel?.d.name ?? 'Rider'}>
        {sel && (
          <RiderDetail
            d={sel.d}
            status={sel.status}
            completed={sel.completed}
            weekly={riderWeekly(sel.d, bookings, deliveries)}
            jobs={[...bookings.filter((b) => b.driver?.id === sel.d.id).map((b) => ({ id: b.id, ref: b.reference, date: b.date, status: b.status as string })), ...deliveries.filter((x) => x.rider?.id === sel.d.id).map((x) => ({ id: x.id, ref: x.reference, date: x.date, status: x.stage as string }))]}
            onAvailability={(s) => setAvailability(sel.d, s)}
            onEdit={() => setEditing(sel.d)}
          />
        )}
      </Drawer>

      <RiderForm editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function RiderDetail({ d, status, completed, weekly, jobs, onAvailability, onEdit }: { d: Driver; status: RiderStatus; completed: number; weekly: number[]; jobs: { id: string; ref: string; date: string; status: string }[]; onAvailability: (s: 'available' | 'offline') => void; onEdit: () => void }) {
  const today = todayISO();
  return (
    <div className="text-sm">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <Avatar src={d.avatar} name={d.name} size={52} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold text-ink-900">{d.name}</p>
          <p className="truncate text-xs text-muted">{d.vehicle || 'Vehicle not set'}{d.plate && <> · <span className="font-mono">{d.plate}</span></>}</p>
        </div>
        <button type="button" onClick={onEdit} aria-label={`Edit ${d.name}`} className="grid size-10 place-items-center rounded-xl border border-line text-text-2 hover:text-brand-700"><Pencil className="size-4" /></button>
        {d.phone && <a href={telHref(d.phone)} aria-label={`Call ${d.name}`} className="grid size-10 place-items-center rounded-xl border border-line text-text-2 hover:text-brand-700"><Phone className="size-4" /></a>}
      </div>

      {d.active !== false && (
        <DrawerSection title="Availability">
          {status === 'on_trip' ? (
            <p className="rounded-lg bg-go-50 px-3 py-2 text-xs font-semibold text-go-700">On a trip now — availability returns when their active jobs finish.</p>
          ) : (
            <div role="radiogroup" aria-label="Rider availability" className="grid grid-cols-2 gap-1">
              {(['available', 'offline'] as const).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={status === s} onClick={() => status !== s && onAvailability(s)} className={cn('flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition', status === s ? 'bg-ink-900 text-white' : 'bg-surface-2 text-text-2 hover:bg-brand-50')}>
                  {s === 'available' ? <UserCheck className="size-3.5" aria-hidden /> : <UserX className="size-3.5" aria-hidden />}{STATUS_META[s].label}
                </button>
              ))}
            </div>
          )}
        </DrawerSection>
      )}

      <DrawerSection title="Performance">
        <p className="mb-1 text-xs font-semibold text-text-2">Completed jobs per week · last 12 weeks</p>
        <StackedBars title={`${d.name} completed jobs per week`} height={150} series={[{ key: 'trips', label: 'Completed', color: seriesColor[(d.kind ?? 'motorcycle') as SeriesKey] }]} data={weekly.map((v, i) => ({ label: `W${i + 1}`, sub: `Week of ${formatDate(addDays(today, (i - 11) * 7), { day: 'numeric', month: 'short' })}`, values: { trips: v } }))} />
        <dl className="mt-2 divide-y divide-line">
          <Kv label="Completed jobs">{fmtInt(completed)}</Kv>
          <Kv label="Service">{SERIES.find((s) => s.key === d.kind)?.label ?? '—'}</Kv>
          <Kv label="Base area">{d.areaId ? findArea(DEFAULT_CITY, d.areaId)?.name ?? '—' : '—'}</Kv>
          {d.createdAt && <Kv label="Added">{formatDate(d.createdAt)}</Kv>}
        </dl>
      </DrawerSection>

      <DrawerSection title={`Assigned jobs (${jobs.length})`}>
        {jobs.length ? (
          <ul className="divide-y divide-line">
            {jobs.map((j) => <li key={j.id} className="flex items-center justify-between gap-2 py-2"><span className="font-mono text-xs">{j.ref}</span><span className="flex items-center gap-2"><span className="text-[11px] text-muted">{formatDate(j.date, { day: 'numeric', month: 'short' })}</span><StatusBadge status={j.status} /></span></li>)}
          </ul>
        ) : <p className="text-xs text-muted">No jobs assigned yet.</p>}
      </DrawerSection>
    </div>
  );
}

const riderSchema = { name: [required('Enter the rider’s name')], phone: [required('Enter a phone number'), phone()] };

function RiderForm({ editing, onClose }: { editing: Driver | 'new' | null; onClose: () => void }) {
  const toast = useToast();
  const existing = editing && editing !== 'new' ? editing : null;
  const blank = { name: '', phone: '', vehicle: '', plate: '', kind: 'motorcycle', areaId: '' };
  const f = useForm(blank, riderSchema);
  const [busy, setBusy] = useState(false);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  const key = editing === 'new' ? 'new' : existing?.id ?? null;
  if (key !== openedFor) {
    setOpenedFor(key);
    f.patch(existing ? { name: existing.name, phone: existing.phone, vehicle: existing.vehicle, plate: existing.plate, kind: existing.kind ?? 'motorcycle', areaId: existing.areaId ?? '' } : blank);
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.check()) return;
    const v = { name: f.values.name.trim(), phone: f.values.phone.trim(), vehicle: f.values.vehicle.trim(), plate: f.values.plate.trim().toUpperCase(), kind: f.values.kind as Driver['kind'], areaId: f.values.areaId || undefined };
    if (existing) {
      driverService.update(existing.id, v);
      toast({ title: 'Rider updated', body: v.name });
      onClose();
      return;
    }
    setBusy(true);
    const res = await driverService.create(v);
    setBusy(false);
    if (!res.ok) return toast({ title: 'Could not add rider', body: res.error, tone: 'error' });
    toast({ title: 'Rider added', body: `${v.name} can now be assigned to jobs once set available.` });
    onClose();
  };

  return (
    <Modal open={!!editing} onClose={onClose} title={existing ? `Edit ${existing.name}` : 'Add a rider'} description="Riders appear in the assignment lists for bookings and deliveries.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Input label="Full name" required {...f.field('name')} />
        <Input label="Phone" required type="tel" placeholder="0803 000 0000" {...f.field('phone')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Vehicle" optional placeholder="e.g. Bajaj Boxer 150 · Red" {...f.field('vehicle')} />
          <Input label="Plate number" optional placeholder="AWK-000-XX" className="uppercase" {...f.field('plate')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Service" options={SERIES.map((s) => ({ value: s.key, label: s.label }))} {...f.field('kind')} />
          <Select label="Base area" optional placeholder="Any area" options={areaOptions} {...f.field('areaId')} />
        </div>
        <Button type="submit" block loading={busy}>{existing ? 'Save changes' : 'Add rider'}</Button>
      </form>
    </Modal>
  );
}
