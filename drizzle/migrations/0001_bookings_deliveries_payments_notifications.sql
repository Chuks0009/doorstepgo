do $$
declare t text;
begin
  foreach t in array array['bookings','deliveries','payments','notifications'] loop
    execute format('create table public.%I (
      id text primary key,
      user_id uuid not null,
      reference text,
      data jsonb not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )', t);
    execute format('create index %I on public.%I (user_id, created_at desc)', t || '_user_idx', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Owners and admins read" on public.%I for select to authenticated using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), ''admin'')))', t);
    execute format('create policy "Owners create" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "Owners and admins update" on public.%I for update to authenticated using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), ''admin''))) with check ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), ''admin'')))', t);
    execute format('create policy "Owners delete" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;