-- Groundmasters.ph: quotation, demo and inquiry requests from the website.
-- Its own Supabase project (cdkfczblbnigrqwflugu), set up the same way as Golfcarts.ph's quotes: visitors can add a
-- request, and only people in the staff table below can read or change them, in admin.html.
-- Run this whole file once in Supabase -> SQL Editor. Running it again is safe.
-- Staff sign in with email and password: create each one in Authentication -> Users -> Add user (with
-- "Auto Confirm User" ticked), using the same email as in the staff table.

-- ---------- Staff: who can use the admin, and as what ----------
create table if not exists public.staff (
    email text primary key check (email = lower(email)),
    role text not null check (role in ('master', 'pricing', 'sales', 'marketing')),
    added_at timestamptz not null default now()
);
alter table public.staff enable row level security;

-- The first staff. To add someone later:
--   insert into public.staff (email, role) values ('name@sjkguahan.com', 'sales');
insert into public.staff (email, role) values
    ('donnavalonda@sjkguahan.com', 'master'),
    ('jrowel_algo@sjkguahan.com', 'master'),
    ('jamesugarte@sjkguahan.com', 'master'),
    ('matthew@sjkguahan.com', 'pricing'),
    ('jasperbuiza@sjkguahan.com', 'sales'),
    ('albertventura@sjkguahan.com', 'sales'),
    ('gabyuzon@sjkguahan.com', 'sales'),
    ('johncarlo.aguilar@sjkguahan.com', 'sales'),
    ('michael.serna@sjkguahan.com', 'marketing'),
    ('carlovaldez@sjkguahan.com', 'marketing')
on conflict (email) do nothing;
delete from public.staff where email = 'jerusvergara@sjkguahan.com';

-- The signed-in person's staff role, or null for anyone else. security definer: it reads staff without going
-- through staff's own policies.
create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
    select role from public.staff where email = lower(auth.jwt() ->> 'email')
$$;

-- Staff can see the staff list; super admins change it
drop policy if exists staff_read on public.staff;
create policy staff_read on public.staff for select to authenticated using (public.staff_role() is not null);
drop policy if exists staff_change on public.staff;
create policy staff_change on public.staff for all to authenticated
    using (public.staff_role() = 'master') with check (public.staff_role() = 'master');

-- ---------- Requests ----------

create table if not exists public.gm_inquiries (
    id bigint generated always as identity primary key,
    reference text not null,
    type text not null default 'Quotation'
        check (type in ('Quotation', 'Demo', 'Government quotation', 'Inquiry')),
    source text not null default '',          -- the page it was sent from
    name text not null,
    organization text not null default '',
    email text not null,
    phone text not null default '',
    notes text not null default '',
    items jsonb not null default '[]',         -- [{ "brand", "model", "category", "qty" }]
    status text not null default 'New' check (status in ('New', 'Contacted', 'Quoted', 'Sold', 'Lost')),
    status_by text,
    status_at timestamptz,
    created_at timestamptz not null default now()
);
create index if not exists gm_inquiries_created_at on public.gm_inquiries (created_at desc);

-- Who changed a status, and when, comes from the sign-in
create or replace function public.stamp_quote_status() returns trigger
language plpgsql as $$
begin
    if new.status is distinct from old.status then
        new.status_by := lower(auth.jwt() ->> 'email');
        new.status_at := now();
    end if;
    return new;
end $$;

drop trigger if exists gm_inquiries_stamp_status on public.gm_inquiries;
create trigger gm_inquiries_stamp_status before update on public.gm_inquiries
    for each row execute function public.stamp_quote_status();

alter table public.gm_inquiries enable row level security;

-- Visitors can only add a new request; they can't read any back
drop policy if exists gm_inquiries_insert on public.gm_inquiries;
create policy gm_inquiries_insert on public.gm_inquiries for insert to anon, authenticated
    with check (status = 'New' and status_by is null and status_at is null
        and char_length(name) <= 200 and char_length(email) <= 200 and char_length(notes) <= 4000);

drop policy if exists gm_inquiries_read on public.gm_inquiries;
create policy gm_inquiries_read on public.gm_inquiries for select to authenticated
    using (public.staff_role() in ('master', 'pricing', 'sales'));

drop policy if exists gm_inquiries_status on public.gm_inquiries;
create policy gm_inquiries_status on public.gm_inquiries for update to authenticated
    using (public.staff_role() in ('master', 'sales')) with check (public.staff_role() in ('master', 'sales'));

drop policy if exists gm_inquiries_delete on public.gm_inquiries;
create policy gm_inquiries_delete on public.gm_inquiries for delete to authenticated
    using (public.staff_role() = 'master');

-- Staff change the status only; the customer's request stays as it was sent
revoke update on public.gm_inquiries from anon, authenticated;
grant update (status) on public.gm_inquiries to authenticated;
grant insert on public.gm_inquiries to anon, authenticated;
grant select, delete on public.gm_inquiries to authenticated;
