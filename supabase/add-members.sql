-- ---------- Members: customer accounts, as on Golfcarts.ph ----------
-- Anyone can sign up on the website (the account button in the header) to keep their requests in one place and have
-- the quote form filled in for them. Staff use the same sign-in box: a staff email goes to admin.html instead, and
-- gets no member profile.
-- Run groundmasters.sql first (it makes staff and gm_inquiries). Safe to run again.
--
-- In Supabase, Authentication -> URL Configuration -> Redirect URLs must include the site's pages, so the links in
-- the confirmation and password emails come back here:
--   https://sjk-donna.github.io/groundmasters.ph/**   and, once the domain is live,   https://groundmasters.ph/**

create table if not exists public.gm_members (
    id uuid primary key references auth.users (id) on delete cascade,
    name text not null,
    organization text not null default '',
    email text not null,
    phone text not null default '',
    news boolean not null default true,
    joined_at timestamptz not null default now()
);

-- A new account gets its member profile from the sign-up form (name, organization, phone and news come as user
-- metadata). Staff emails don't: staff are not members.
create or replace function public.gm_create_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if exists (select 1 from public.staff where email = lower(new.email)) then return new; end if;
    insert into public.gm_members (id, name, organization, email, phone, news)
    values (new.id,
            left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)), 120),
            left(coalesce(new.raw_user_meta_data ->> 'organization', ''), 160),
            lower(new.email),
            left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 40),
            coalesce((new.raw_user_meta_data ->> 'news')::boolean, true))
    on conflict (id) do nothing;
    return new;
end $$;

drop trigger if exists gm_on_auth_user_created on auth.users;
create trigger gm_on_auth_user_created after insert on auth.users
    for each row execute function public.gm_create_member();

alter table public.gm_members enable row level security;

-- Members read and change their own profile (not their id, email or join date); super admins and sales read all
drop policy if exists gm_members_read on public.gm_members;
create policy gm_members_read on public.gm_members for select to authenticated
    using (id = auth.uid() or public.staff_role() in ('master', 'sales'));
drop policy if exists gm_members_update_own on public.gm_members;
create policy gm_members_update_own on public.gm_members for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());
revoke all on public.gm_members from anon;
revoke insert, update, delete on public.gm_members from authenticated;
grant select on public.gm_members to authenticated;
grant update (name, organization, phone, news) on public.gm_members to authenticated;

-- ---------- A member's requests ----------
-- A request sent while signed in as a member keeps who sent it, so it shows in their account
alter table public.gm_inquiries add column if not exists member_id uuid references public.gm_members (id) on delete set null;
create index if not exists gm_inquiries_member on public.gm_inquiries (member_id);

drop policy if exists gm_inquiries_insert on public.gm_inquiries;
create policy gm_inquiries_insert on public.gm_inquiries for insert to anon, authenticated
    with check (status = 'New' and status_by is null and status_at is null
        and (member_id is null or member_id = auth.uid())
        and char_length(name) <= 200 and char_length(email) <= 200 and char_length(notes) <= 4000);

-- Staff read every request (as before); a member reads their own
drop policy if exists gm_inquiries_read on public.gm_inquiries;
create policy gm_inquiries_read on public.gm_inquiries for select to authenticated
    using (public.staff_role() in ('master', 'pricing', 'sales') or (member_id is not null and member_id = auth.uid()));

notify pgrst, 'reload schema';
