-- =====================================================================
-- DoorstepGo — real-time backend (Lovable Cloud / Supabase)
--
-- · profiles         one row per auth user; role decides customer vs staff
-- · operational data bookings, deliveries, market_orders (owned by a user or a guest)
-- · intake           quotes, merchants, contact_messages, complaints, newsletter
-- · staff data       drivers, payments
-- · notifications    written by triggers whenever a record's status changes
--
-- Each operational table keeps the full domain object in `data` (jsonb) and
-- exposes the fields the database needs to reason about (owner, status) as
-- real columns, so access rules never depend on JSON payloads.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- Roles & profiles
-- ---------------------------------------------------------------------
do $$ begin
  create type public.app_role as enum ('customer', 'merchant', 'driver', 'dispatcher', 'admin');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  role public.app_role not null default 'customer',
  username text unique,
  avatar text,
  member_since date not null default current_date,
  loyalty_points integer not null default 0,
  referral_code text unique,
  referred_by text,
  referral_rewarded boolean not null default false,
  saved_addresses jsonb not null default '[]'::jsonb,
  favourite_services jsonb not null default '[]'::jsonb,
  preferences jsonb not null default '{"sms":true,"email":true,"push":true,"whatsapp":true,"marketing":false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Staff check used by every policy. SECURITY DEFINER so it can read profiles
-- without recursing through the profiles policies.
create or replace function public.is_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.role in ('admin', 'dispatcher'));
$$;

create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.role = 'admin');
$$;

-- Staff accounts sign in with a username. Their auth email is derived from it
-- and is never a real inbox.
create or replace function public.staff_email(p_username text)
returns text language sql immutable as $$
  select lower(trim(p_username)) || '@staff.doorstepgo.app';
$$;

-- New auth user → profile. Public sign-ups are always customers, and nobody
-- can register an address on the staff domain through public sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_staff_account boolean := coalesce((new.raw_app_meta_data ->> 'staff')::boolean, false);
  first_name text := split_part(coalesce(new.raw_user_meta_data ->> 'name', ''), ' ', 1);
begin
  if new.email ilike '%@staff.doorstepgo.app' and not is_staff_account then
    raise exception 'This email address cannot be used to sign up.';
  end if;

  insert into public.profiles (id, name, email, phone, referral_code, referred_by)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    case when is_staff_account then '' else coalesce(new.email, '') end,
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    upper(left(regexp_replace(coalesce(nullif(first_name, ''), 'DSG'), '[^A-Za-z]', '', 'g') || 'DSG', 4))
      || '-GO-' || upper(substr(replace(new.id::text, '-', ''), 1, 5)),
    -- Only keep a referral code that belongs to a real customer.
    (select p.referral_code from public.profiles p
      where p.referral_code = upper(trim(new.raw_user_meta_data ->> 'referred_by')) and p.role = 'customer')
  );

  if not is_staff_account then
    insert into public.notifications (user_id, type, title, body)
    values (new.id, 'system', 'Welcome to DoorstepGo' || coalesce(', ' || nullif(first_name, ''), '') || '!',
            'Your account is ready. Book a ride, send a package or order from the market — we''ll keep you updated here.');
  end if;
  return new;
end $$;

-- Customers may edit their own name, phone, avatar, addresses and preferences
-- but never their role, username, points or referral code.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and coalesce(current_setting('dsg.system_write', true), '') <> 'on' then
    if new.role is distinct from old.role
       or new.username is distinct from old.username
       or new.loyalty_points is distinct from old.loyalty_points
       or new.referral_code is distinct from old.referral_code
       or new.referred_by is distinct from old.referred_by
       or new.referral_rewarded is distinct from old.referral_rewarded
       or new.email is distinct from old.email then
      raise exception 'You cannot change these account fields.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

alter table public.profiles enable row level security;
drop policy if exists "profiles: read own or staff" on public.profiles;
create policy "profiles: read own or staff" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
drop policy if exists "profiles: update own or admin" on public.profiles;
create policy "profiles: update own or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Operational records: rides, deliveries, market orders
-- ---------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending',
  payment_status text not null default 'unpaid',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending',
  stage text not null default 'received',
  payment_status text not null default 'unpaid',
  delivery_code text not null,
  confirm_attempts integer not null default 0,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.market_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'placed',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_user_idx on public.bookings (user_id, created_at desc);
create index if not exists deliveries_user_idx on public.deliveries (user_id, created_at desc);
create index if not exists market_orders_user_idx on public.market_orders (user_id, created_at desc);

-- Keep the normalised columns and the JSON payload in step, and stop
-- customers from changing anything except a cancellation/modification request.
create or replace function public.guard_operational_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  staff boolean := public.is_staff();
begin
  -- The normalised columns are the source of truth; mirror them into data.
  if tg_op = 'INSERT' then
    if not staff then
      if new.user_id is distinct from auth.uid() and not (new.user_id is null) then
        raise exception 'You can only create records for your own account.';
      end if;
      new.status := case when tg_table_name = 'market_orders' then 'placed' else 'pending' end;
      if tg_table_name <> 'market_orders' then new.payment_status := 'unpaid'; end if;
      if tg_table_name = 'deliveries' then new.stage := 'received'; end if;
    end if;
    new.created_at := now();
  else
    if not staff then
      if old.user_id is distinct from auth.uid() then
        raise exception 'Not allowed.';
      end if;
      if new.user_id is distinct from old.user_id
         or (tg_table_name <> 'market_orders' and new.payment_status is distinct from old.payment_status)
         or (tg_table_name = 'deliveries' and (new.stage is distinct from old.stage or new.delivery_code is distinct from old.delivery_code))
         or new.data -> 'fare' is distinct from old.data -> 'fare'
         or new.data -> 'total' is distinct from old.data -> 'total'
         or new.data -> 'driver' is distinct from old.data -> 'driver'
         or new.data -> 'rider' is distinct from old.data -> 'rider' then
        raise exception 'Only DoorstepGo staff can change this.';
      end if;
      if new.status is distinct from old.status
         and new.status not in ('cancelled', 'cancellation_requested', 'modification_requested') then
        raise exception 'Only DoorstepGo staff can change the status.';
      end if;
    end if;
    new.created_at := old.created_at;
  end if;

  new.data := new.data
    || jsonb_build_object('status', new.status)
    || case when tg_table_name <> 'market_orders' then jsonb_build_object('paymentStatus', new.payment_status) else '{}'::jsonb end
    || case when tg_table_name = 'deliveries' then jsonb_build_object('stage', new.stage, 'deliveryCode', new.delivery_code) else '{}'::jsonb end;
  new.updated_at := now();
  return new;
end $$;

-- Notifications for the record owner whenever something meaningful happens.
create or replace function public.notify_operational_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  ref text := new.reference;
  link text;
  ntype text;
  title text;
  body text;
  person text;
begin
  if new.user_id is null then return new; end if;

  if tg_table_name = 'bookings' then
    link := '/dashboard/bookings/' || new.id;
    person := new.data #>> '{driver,name}';
    if tg_op = 'INSERT' then
      ntype := 'booking_confirmed'; title := 'Booking received';
      body := 'We have received ' || ref || '. You will be notified as soon as a driver is assigned.';
    elsif new.status is distinct from old.status then
      case new.status
        when 'confirmed' then ntype := 'booking_confirmed'; title := 'Booking confirmed'; body := ref || ' is confirmed.';
        when 'driver_assigned' then ntype := 'driver_assigned'; title := 'Driver assigned'; body := coalesce(person, 'A driver') || ' has been assigned to ' || ref || '.';
        when 'driver_arriving' then ntype := 'driver_arrived'; title := 'Your driver is on the way'; body := coalesce(person, 'Your driver') || ' is heading to your pickup point.';
        when 'in_progress' then ntype := 'ride_started'; title := 'Trip started'; body := ref || ' is in progress.';
        when 'completed' then ntype := 'ride_completed'; title := 'Trip completed'; body := 'Thanks for riding with DoorstepGo. ' || ref || ' is complete.';
        when 'cancelled' then ntype := 'booking_cancelled'; title := 'Booking cancelled'; body := ref || ' has been cancelled.';
        when 'cancellation_requested' then ntype := 'system'; title := 'Cancellation requested'; body := 'We received your cancellation request for ' || ref || '.';
        when 'modification_requested' then ntype := 'system'; title := 'Change requested'; body := 'We received your change request for ' || ref || '. We will confirm shortly.';
        else return new;
      end case;
    elsif new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
      ntype := 'payment_confirmed'; title := 'Payment received'; body := 'Payment for ' || ref || ' has been recorded.';
    else
      return new;
    end if;
  elsif tg_table_name = 'deliveries' then
    link := '/dashboard/deliveries/' || new.id;
    if tg_op = 'INSERT' then
      ntype := 'booking_confirmed'; title := 'Delivery booked';
      body := ref || ' received. Share delivery code ' || new.delivery_code || ' with your recipient.';
    elsif new.stage is distinct from old.stage then
      case new.stage
        when 'rider_assigned' then ntype := 'driver_assigned'; title := 'Rider assigned'; body := coalesce(new.data #>> '{rider,name}', 'A rider') || ' will handle ' || ref || '.';
        when 'heading_to_pickup' then ntype := 'driver_assigned'; title := 'Rider heading to pickup'; body := 'Your rider is on the way to collect ' || ref || '.';
        when 'collected' then ntype := 'delivery_collected'; title := 'Package collected'; body := ref || ' has been collected.';
        when 'in_transit' then ntype := 'delivery_in_transit'; title := 'Package in transit'; body := ref || ' is on the way.';
        when 'approaching' then ntype := 'delivery_in_transit'; title := 'Rider approaching'; body := 'Your rider is close to the drop-off for ' || ref || '.';
        when 'delivered' then ntype := 'delivery_completed'; title := 'Delivery completed'; body := ref || ' has been delivered.';
        else return new;
      end case;
    elsif new.status is distinct from old.status and new.status in ('cancelled', 'cancellation_requested') then
      ntype := 'booking_cancelled';
      title := case when new.status = 'cancelled' then 'Delivery cancelled' else 'Cancellation requested' end;
      body := ref || case when new.status = 'cancelled' then ' has been cancelled.' else ': we received your cancellation request.' end;
    elsif new.payment_status is distinct from old.payment_status and new.payment_status = 'paid' then
      ntype := 'payment_confirmed'; title := 'Payment received'; body := 'Payment for ' || ref || ' has been recorded.';
    else
      return new;
    end if;
  else -- market_orders
    link := '/dashboard/market-orders';
    if tg_op = 'INSERT' then
      ntype := 'booking_confirmed'; title := 'Market order placed';
      body := ref || ' received. We will confirm prices and delivery time shortly.';
    elsif new.status is distinct from old.status then
      ntype := case new.status when 'delivered' then 'delivery_completed' when 'out_for_delivery' then 'delivery_in_transit' when 'cancelled' then 'booking_cancelled' else 'system' end;
      title := 'Market order ' || replace(new.status, '_', ' ');
      body := coalesce((new.data -> 'history' -> -1 ->> 'note'), ref || ' is now ' || replace(new.status, '_', ' ') || '.');
    else
      return new;
    end if;
  end if;

  insert into public.notifications (user_id, type, title, body, reference, link)
  values (new.user_id, ntype, title, body, ref, link);
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['bookings', 'deliveries', 'market_orders'] loop
    execute format('drop trigger if exists %1$s_guard on public.%1$s', t);
    execute format('create trigger %1$s_guard before insert or update on public.%1$s for each row execute function public.guard_operational_write()', t);
    execute format('drop trigger if exists %1$s_notify on public.%1$s', t);
    execute format('create trigger %1$s_notify after insert or update on public.%1$s for each row execute function public.notify_operational_change()', t);

    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists "%1$s: read own or staff" on public.%1$s', t);
    execute format('create policy "%1$s: read own or staff" on public.%1$s for select using (user_id = auth.uid() or public.is_staff())', t);
    execute format('drop policy if exists "%1$s: create" on public.%1$s', t);
    execute format('create policy "%1$s: create" on public.%1$s for insert with check (user_id is null or user_id = auth.uid() or public.is_staff())', t);
    execute format('drop policy if exists "%1$s: update own or staff" on public.%1$s', t);
    execute format('create policy "%1$s: update own or staff" on public.%1$s for update using (user_id = auth.uid() or public.is_staff())', t);
    execute format('drop policy if exists "%1$s: delete staff" on public.%1$s', t);
    execute format('create policy "%1$s: delete staff" on public.%1$s for delete using (public.is_admin())', t);
  end loop;
end $$;

-- Public tracking by reference (guests and signed-in users alike). Returns the
-- record payload only for an exact reference match.
create or replace function public.track_reference(p_kind text, p_reference text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  ref text := upper(trim(p_reference));
  out jsonb;
begin
  if p_kind = 'booking' then
    select data || jsonb_build_object('id', id, 'reference', reference, 'createdAt', created_at, 'userId', user_id) into out
      from public.bookings where reference = ref;
  elsif p_kind = 'delivery' then
    -- The delivery code is the recipient's proof; never expose it publicly.
    select (data - 'deliveryCode') || jsonb_build_object('id', id, 'reference', reference, 'createdAt', created_at, 'userId', user_id, 'deliveryCode', '') into out
      from public.deliveries where reference = ref;
  elsif p_kind = 'market' then
    select data || jsonb_build_object('id', id, 'reference', reference, 'createdAt', created_at, 'userId', user_id) into out
      from public.market_orders where reference = ref;
  end if;
  return out;
end $$;

-- Recipient confirms a delivery with the code they were given. Errors are
-- returned (not raised) so failed attempts are counted; 5 wrong codes lock
-- online confirmation and the team confirms by phone instead.
create or replace function public.confirm_delivery(p_reference text, p_code text, p_received_by text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  rec public.deliveries;
begin
  -- Writes below run on the recipient's behalf; let the guard trigger allow them.
  perform set_config('dsg.system_write', 'on', true);
  select * into rec from public.deliveries where reference = upper(trim(p_reference)) for update;
  if rec.id is null then return jsonb_build_object('ok', false, 'error', 'Delivery not found.'); end if;
  if rec.status in ('cancelled', 'completed') then return jsonb_build_object('ok', false, 'error', 'This delivery is already closed.'); end if;
  if rec.confirm_attempts >= 5 then
    return jsonb_build_object('ok', false, 'error', 'Too many incorrect codes. Please contact DoorstepGo support to confirm this delivery.');
  end if;
  if trim(coalesce(p_code, '')) <> rec.delivery_code then
    update public.deliveries set confirm_attempts = confirm_attempts + 1 where id = rec.id;
    return jsonb_build_object('ok', false, 'error', 'That delivery code does not match. ' || (4 - rec.confirm_attempts) || ' attempt(s) left.');
  end if;

  update public.deliveries set
    stage = 'delivered',
    status = 'completed',
    data = data
      || jsonb_build_object('proof', jsonb_build_object('method', 'code', 'at', now(), 'receivedBy', p_received_by))
      || jsonb_build_object('timeline', (
        select coalesce(jsonb_agg(case when (e ->> 'done')::boolean then e else e || jsonb_build_object('done', true, 'at', now()) end), '[]'::jsonb)
        from jsonb_array_elements(data -> 'timeline') e))
  where id = rec.id;
  return jsonb_build_object('ok', true);
end $$;

-- confirm_delivery runs as the function owner; let the guard trigger treat
-- that system write like a staff write.
create or replace function public.is_staff(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(current_setting('dsg.system_write', true), '') = 'on'
      or exists (select 1 from public.profiles p where p.id = uid and p.role in ('admin', 'dispatcher'));
$$;

-- Loyalty: when a job completes, the customer earns 1 point per ₦50 of the
-- fare. A referred customer's first completed job also rewards the referrer.
create or replace function public.award_loyalty()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  total numeric := coalesce((new.data #>> '{fare,total}')::numeric, (new.data ->> 'total')::numeric, 0);
  earned integer := floor(total / 50);
  me public.profiles;
  referrer uuid;
begin
  if new.user_id is null or new.status not in ('completed', 'delivered') or old.status in ('completed', 'delivered') then return new; end if;
  perform set_config('dsg.system_write', 'on', true);

  if earned > 0 then
    update public.profiles set loyalty_points = loyalty_points + earned where id = new.user_id;
    insert into public.notifications (user_id, type, title, body, reference, link)
    values (new.user_id, 'promo', 'You earned ' || earned || ' points', earned || ' loyalty points were added for ' || new.reference || '.', new.reference, '/dashboard/rewards');
  end if;

  select * into me from public.profiles where id = new.user_id for update;
  if me.referred_by is not null and not me.referral_rewarded then
    select id into referrer from public.profiles where referral_code = me.referred_by and id <> me.id;
    update public.profiles set referral_rewarded = true where id = me.id;
    if referrer is not null then
      update public.profiles set loyalty_points = loyalty_points + 300 where id = referrer;
      insert into public.notifications (user_id, type, title, body, link)
      values (referrer, 'promo', 'Referral reward: 300 points', coalesce(nullif(split_part(me.name, ' ', 1), ''), 'A friend') || ' completed their first DoorstepGo job with your code.', '/dashboard/rewards');
    end if;
  end if;
  return new;
end $$;

do $
declare t text;
begin
  foreach t in array array['bookings', 'deliveries', 'market_orders'] loop
    execute format('drop trigger if exists %1$s_loyalty on public.%1$s', t);
    execute format('create trigger %1$s_loyalty after update of status on public.%1$s for each row execute function public.award_loyalty()', t);
  end loop;
end $;

-- ---------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'system',
  title text not null,
  body text not null default '',
  channels text[] not null default array['in_app'],
  link text,
  reference text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "notifications: read own" on public.notifications;
create policy "notifications: read own" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notifications: update own" on public.notifications;
create policy "notifications: update own" on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications: delete own" on public.notifications;
create policy "notifications: delete own" on public.notifications for delete using (user_id = auth.uid());
drop policy if exists "notifications: staff send" on public.notifications;
create policy "notifications: staff send" on public.notifications for insert with check (public.is_staff());

-- ---------------------------------------------------------------------
-- Intake: quotes, merchant sign-ups, contact messages, complaints
-- ---------------------------------------------------------------------
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'new',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'lead',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'open',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'open',
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.guard_intake_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_staff() then
      new.status := case tg_table_name when 'quotes' then 'new' when 'merchants' then 'lead' else 'open' end;
      if new.user_id is not null and new.user_id is distinct from auth.uid() then new.user_id := null; end if;
    end if;
    new.created_at := now();
  else
    new.created_at := old.created_at;
  end if;
  new.data := new.data || jsonb_build_object('status', new.status);
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['quotes', 'merchants', 'contact_messages', 'complaints'] loop
    execute format('drop trigger if exists %1$s_guard on public.%1$s', t);
    execute format('create trigger %1$s_guard before insert or update on public.%1$s for each row execute function public.guard_intake_write()', t);
    execute format('alter table public.%1$s enable row level security', t);
    execute format('drop policy if exists "%1$s: anyone can submit" on public.%1$s', t);
    execute format('create policy "%1$s: anyone can submit" on public.%1$s for insert with check (true)', t);
    execute format('drop policy if exists "%1$s: read own or staff" on public.%1$s', t);
    execute format('create policy "%1$s: read own or staff" on public.%1$s for select using ((user_id is not null and user_id = auth.uid()) or public.is_staff())', t);
    execute format('drop policy if exists "%1$s: staff update" on public.%1$s', t);
    execute format('create policy "%1$s: staff update" on public.%1$s for update using (public.is_staff())', t);
    execute format('drop policy if exists "%1$s: admin delete" on public.%1$s', t);
    execute format('create policy "%1$s: admin delete" on public.%1$s for delete using (public.is_admin())', t);
  end loop;
end $$;

-- Newsletter: write-only for the public, readable by staff only.
create table if not exists public.newsletter_subscribers (
  email text primary key check (email = lower(email) and position('@' in email) > 1),
  created_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
drop policy if exists "newsletter: anyone can subscribe" on public.newsletter_subscribers;
create policy "newsletter: anyone can subscribe" on public.newsletter_subscribers for insert with check (true);
drop policy if exists "newsletter: staff read" on public.newsletter_subscribers;
create policy "newsletter: staff read" on public.newsletter_subscribers for select using (public.is_staff());

-- ---------------------------------------------------------------------
-- Staff data: drivers / riders and payment records
-- ---------------------------------------------------------------------
create table if not exists public.drivers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  vehicle text not null default '',
  plate text not null default '',
  kind text not null default 'motorcycle',
  area_id text,
  status text not null default 'offline',
  rating numeric(3, 2) not null default 0,
  trips integer not null default 0,
  avatar text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists drivers_touch on public.drivers;
create trigger drivers_touch before update on public.drivers for each row execute function public.touch_updated_at();
alter table public.drivers enable row level security;
drop policy if exists "drivers: staff manage" on public.drivers;
create policy "drivers: staff manage" on public.drivers for all using (public.is_staff()) with check (public.is_staff());

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  booking_reference text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  method text not null default 'cash',
  status text not null default 'paid',
  description text not null default '',
  recorded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists payments_user_idx on public.payments (user_id, created_at desc);
alter table public.payments enable row level security;
drop policy if exists "payments: read own or staff" on public.payments;
create policy "payments: read own or staff" on public.payments for select using (user_id = auth.uid() or public.is_staff());
drop policy if exists "payments: staff record" on public.payments;
create policy "payments: staff record" on public.payments for insert with check (public.is_staff());
drop policy if exists "payments: staff update" on public.payments;
create policy "payments: staff update" on public.payments for update using (public.is_staff());

-- The auth trigger is created last because it writes notifications.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Staff accounts (username + password)
--
-- Create the FIRST admin from the SQL editor (or ask Lovable to run it):
--   select public.create_staff_account('yourusername', 'a-strong-password', 'Your Name');
-- After that, signed-in admins can create more staff from the console.
-- ---------------------------------------------------------------------
create or replace function public.create_staff_account(
  p_username text, p_password text, p_name text, p_role public.app_role default 'admin'
) returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  via_api boolean := coalesce(current_setting('request.jwt.claims', true), '') <> '';
  uname text := lower(trim(p_username));
  new_id uuid := gen_random_uuid();
  mail text;
begin
  if via_api and not public.is_admin() then
    raise exception 'Only an admin can create staff accounts.';
  end if;
  if uname !~ '^[a-z0-9][a-z0-9._-]{2,31}$' then
    raise exception 'Usernames are 3–32 characters: letters, numbers, dots, dashes or underscores.';
  end if;
  if length(coalesce(p_password, '')) < 10 then
    raise exception 'Staff passwords must be at least 10 characters.';
  end if;
  if p_role not in ('admin', 'dispatcher') then
    raise exception 'Staff role must be admin or dispatcher.';
  end if;
  if exists (select 1 from public.profiles where username = uname) then
    raise exception 'That username is taken.';
  end if;

  mail := public.staff_email(uname);
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', new_id, 'authenticated', 'authenticated', mail,
    crypt(p_password, gen_salt('bf')), now(),
    jsonb_build_object('provider', 'email', 'providers', array['email'], 'staff', true),
    jsonb_build_object('name', p_name), now(), now(), '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), new_id, new_id::text,
          jsonb_build_object('sub', new_id::text, 'email', mail, 'email_verified', true),
          'email', now(), now(), now());

  update public.profiles set role = p_role, username = uname, name = p_name where id = new_id;
  return new_id;
end $$;

revoke all on function public.create_staff_account(text, text, text, public.app_role) from public, anon;
grant execute on function public.create_staff_account(text, text, text, public.app_role) to authenticated;
grant execute on function public.track_reference(text, text) to anon, authenticated;
grant execute on function public.confirm_delivery(text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles', 'bookings', 'deliveries', 'market_orders', 'notifications', 'quotes', 'merchants', 'contact_messages', 'complaints', 'drivers', 'payments'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
    execute format('alter table public.%I replica identity full', t);
  end loop;
end $$;
