-- ---------- Website chat ----------
-- The chat bubble on every page of Groundmasters.ph, the same as Golfcarts.ph's. A visitor starts a conversation
-- (name, optional email or mobile, their message) and gets an automatic reply; staff read and answer it in
-- admin.html (Chat). Who may answer: super admins, sales and marketing.
-- Visitors never read the tables: each conversation has a secret token the visitor's browser keeps, and the chat_*
-- functions below check it. Staff read the tables directly (the policies at the end).
-- Run groundmasters.sql first (it makes staff_role). Safe to run again.
create table if not exists public.chat_threads (
    id bigserial primary key,
    token uuid not null default gen_random_uuid(),
    name text not null,
    contact text not null default '',
    page text not null default '',
    status text not null default 'open' check (status in ('open', 'closed')),
    created_at timestamptz not null default now(),
    last_message_at timestamptz not null default now(),
    last_sender text not null default 'visitor',
    last_body text not null default '',
    staff_read_at timestamptz
);
create index if not exists chat_threads_last on public.chat_threads (last_message_at desc);

create table if not exists public.chat_messages (
    id bigserial primary key,
    thread_id bigint not null references public.chat_threads (id) on delete cascade,
    sender text not null check (sender in ('visitor', 'staff', 'auto')),
    staff_email text,
    body text not null check (char_length(body) between 1 and 2000),
    created_at timestamptz not null default now()
);
create index if not exists chat_messages_thread on public.chat_messages (thread_id, id);

-- The automatic reply, edited in the admin (one row)
create table if not exists public.chat_settings (
    id int primary key default 1 check (id = 1),
    auto_reply text not null default 'Hi! Thanks for your message. Our team will get back to you here as soon as we can, usually within the day (Mon to Sat, 8am to 5pm). You can also call us at (02) 7745-5089.',
    auto_reply_on boolean not null default true,
    updated_by text,
    updated_at timestamptz
);
insert into public.chat_settings (id) values (1) on conflict (id) do nothing;

alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_settings enable row level security;

-- Who on staff may read and answer chats
create or replace function public.chat_staff() returns boolean
language sql stable security definer set search_path = public as $$
    select coalesce(public.staff_role(), '') in ('master', 'sales', 'marketing')
$$;

-- A visitor starts a conversation: returns its id and secret token, which their browser keeps
create or replace function public.chat_start(p_name text, p_contact text, p_page text, p_body text)
returns table (id bigint, token uuid)
language plpgsql security definer set search_path = public as $$
declare t public.chat_threads; s public.chat_settings;
begin
    p_name := btrim(coalesce(p_name, '')); p_body := btrim(coalesce(p_body, ''));
    if p_name = '' or char_length(p_name) > 80 then raise exception 'Enter your name'; end if;
    if p_body = '' or char_length(p_body) > 2000 then raise exception 'Enter a message of up to 2,000 characters'; end if;
    -- A brake on floods: at most 20 new conversations a minute across the whole site
    if (select count(*) from public.chat_threads c where c.created_at > now() - interval '1 minute') >= 20 then
        raise exception 'Too many messages right now. Try again in a minute.';
    end if;
    insert into public.chat_threads (name, contact, page, last_body)
    values (p_name, left(btrim(coalesce(p_contact, '')), 120), left(coalesce(p_page, ''), 200), left(p_body, 200))
    returning * into t;
    insert into public.chat_messages (thread_id, sender, body) values (t.id, 'visitor', p_body);
    select * into s from public.chat_settings where chat_settings.id = 1;
    if s.auto_reply_on and btrim(s.auto_reply) <> '' then
        insert into public.chat_messages (thread_id, sender, body) values (t.id, 'auto', left(s.auto_reply, 2000));
    end if;
    return query select t.id, t.token;
end $$;

-- A visitor writes again in their conversation (a closed one opens again)
create or replace function public.chat_send(p_id bigint, p_token uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
    p_body := btrim(coalesce(p_body, ''));
    if p_body = '' or char_length(p_body) > 2000 then raise exception 'Enter a message of up to 2,000 characters'; end if;
    if not exists (select 1 from public.chat_threads c where c.id = p_id and c.token = p_token) then raise exception 'Chat not found'; end if;
    if (select count(*) from public.chat_messages m where m.thread_id = p_id and m.sender = 'visitor' and m.created_at > now() - interval '1 minute') >= 10 then
        raise exception 'You are sending messages too fast. Wait a moment.';
    end if;
    insert into public.chat_messages (thread_id, sender, body) values (p_id, 'visitor', p_body);
    update public.chat_threads set last_message_at = now(), last_sender = 'visitor', last_body = left(p_body, 200), status = 'open' where chat_threads.id = p_id;
end $$;

-- A visitor's conversation, without who on staff wrote each reply
create or replace function public.chat_fetch(p_id bigint, p_token uuid)
returns table (id bigint, sender text, body text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
    select m.id, m.sender, m.body, m.created_at from public.chat_messages m
    join public.chat_threads c on c.id = m.thread_id
    where c.id = p_id and c.token = p_token
    order by m.id;
$$;

-- Staff answer
create or replace function public.chat_reply(p_thread bigint, p_body text)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.chat_staff() then raise exception 'Not allowed'; end if;
    p_body := btrim(coalesce(p_body, ''));
    if p_body = '' or char_length(p_body) > 2000 then raise exception 'Enter a reply of up to 2,000 characters'; end if;
    insert into public.chat_messages (thread_id, sender, staff_email, body) values (p_thread, 'staff', lower(auth.jwt() ->> 'email'), p_body);
    update public.chat_threads set last_message_at = now(), last_sender = 'staff', last_body = left(p_body, 200), staff_read_at = now() where chat_threads.id = p_thread;
end $$;

-- Marks a conversation read, or closes and reopens it
create or replace function public.chat_mark_read(p_thread bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.chat_staff() then raise exception 'Not allowed'; end if;
    update public.chat_threads set staff_read_at = now() where chat_threads.id = p_thread;
end $$;

create or replace function public.chat_set_status(p_thread bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.chat_staff() then raise exception 'Not allowed'; end if;
    if p_status not in ('open', 'closed') then raise exception 'Status must be open or closed'; end if;
    update public.chat_threads set status = p_status, staff_read_at = now() where chat_threads.id = p_thread;
end $$;

revoke execute on function public.chat_start(text, text, text, text) from public;
revoke execute on function public.chat_send(bigint, uuid, text) from public;
revoke execute on function public.chat_fetch(bigint, uuid) from public;
grant execute on function public.chat_start(text, text, text, text) to anon, authenticated;
grant execute on function public.chat_send(bigint, uuid, text) to anon, authenticated;
grant execute on function public.chat_fetch(bigint, uuid) to anon, authenticated;
revoke execute on function public.chat_reply(bigint, text) from public, anon;
revoke execute on function public.chat_mark_read(bigint) from public, anon;
revoke execute on function public.chat_set_status(bigint, text) from public, anon;
grant execute on function public.chat_reply(bigint, text) to authenticated;
grant execute on function public.chat_mark_read(bigint) to authenticated;
grant execute on function public.chat_set_status(bigint, text) to authenticated;

-- Staff read every conversation and edit the automatic reply
grant select on public.chat_threads, public.chat_messages, public.chat_settings to authenticated;
grant update on public.chat_settings to authenticated;
drop policy if exists chat_threads_read on public.chat_threads;
create policy chat_threads_read on public.chat_threads for select to authenticated using (public.chat_staff());
drop policy if exists chat_messages_read on public.chat_messages;
create policy chat_messages_read on public.chat_messages for select to authenticated using (public.chat_staff());
drop policy if exists chat_settings_read on public.chat_settings;
create policy chat_settings_read on public.chat_settings for select to authenticated using (public.chat_staff());
drop policy if exists chat_settings_write on public.chat_settings;
create policy chat_settings_write on public.chat_settings for update to authenticated
    using (public.chat_staff()) with check (public.chat_staff());

notify pgrst, 'reload schema';
