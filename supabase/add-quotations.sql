-- ---------- Price book and quotations (admin only) ----------
-- Like Golfcarts.ph's: staff build a priced quotation in admin.html from the price book, it is approved by its gross
-- profit, and it is printed to PDF for the customer. The public site never shows a price.
--
--   gm_parts          the price book: each brand's supplier costs, imported from the SJK App's Groundmasters costing
--                     tools (scripts/import-price-books.js writes supabase/private/gm-price-book.sql, which is kept out
--                     of git because this repository is public) and edited in the admin afterwards
--   gm_brand_pricing  per brand: the landed-cost loading on top of cost x exchange rate, and the target GP
--   gm_pricing        one row: exchange rates, VAT, who approves at which GP, and the quotation's standard terms
--   gm_quotations     the quotations, with the workflow draft -> submitted -> approved -> sent (or returned)
--
-- Who can do what (enforced here, not by the page):
--   super admin (master)  everything, and delete quotations
--   price manager         edit the price book, brand pricing and settings; read quotations; approve or return them
--                         when they are one of the approvers
--   sales                 read the price book; prepare, submit and send quotations; approve when one of the approvers
--   marketing             nothing here
--
-- How a price is worked out (the same as the brand tools, and the admin page shows it):
--   landed (PHP, net of VAT) = cost x exchange rate x (1 + landed %) + local costs per unit (PDI, shipping)
--   price (PHP, VAT inclusive) = landed / (1 - GP %) x 1.12, rounded up
--   GP of a quotation = (total / 1.12 - landed) / (total / 1.12), after any discount
--
-- Run groundmasters.sql first (it makes staff, staff_role and gm_inquiries). Safe to run again.

-- ---------- Price book ----------
create table if not exists public.gm_parts (
    id bigint generated always as identity primary key,
    brand text not null,
    pn text not null,
    description text not null,
    category text not null default '',
    kind text not null default 'accessory' check (kind in ('unit', 'accessory', 'service')),
    models text[] not null default '{}',
    currency text not null default 'USD' check (currency in ('USD', 'EUR', 'GBP', 'PHP')),
    cost numeric check (cost is null or cost >= 0),     -- supplier cost in its currency, net of VAT; null = ask the supplier
    local_php numeric not null default 0,               -- PDI, shipping and other local costs per unit, in pesos
    gp_pct numeric check (gp_pct is null or (gp_pct >= 0 and gp_pct < 100)), -- this item's target GP; null = the brand's
    supplier text not null default '',
    source text not null default 'admin' check (source in ('sjk-app', 'admin')),
    active boolean not null default true,
    updated_by text,
    updated_at timestamptz,
    unique (brand, pn)
);
create index if not exists gm_parts_brand on public.gm_parts (brand, kind);

create table if not exists public.gm_brand_pricing (
    brand text primary key,
    landed_pct numeric not null default 2,
    gp_pct numeric not null default 30 check (gp_pct >= 0 and gp_pct < 100),
    round_unit numeric not null default 5000 check (round_unit > 0),   -- a machine's price is rounded up to this
    updated_by text,
    updated_at timestamptz
);
-- The brand tools' own settings: a 2% FX buffer and 30% GP for the US and European brands; ISEKI's dealer cost carries
-- 11% landed cost and rounds to the thousand; Husqvarna and Wacker Neuson are costed in pesos already
insert into public.gm_brand_pricing (brand, landed_pct, gp_pct, round_unit) values
    ('Jacobsen', 2, 30, 5000), ('Smithco', 2, 30, 5000), ('Campey', 2, 30, 5000), ('Trimax', 2, 20, 5000),
    ('ISEKI', 11, 20, 1000), ('Husqvarna', 0, 25, 1000), ('Wacker Neuson', 0, 18, 1000)
on conflict (brand) do nothing;

create table if not exists public.gm_pricing (
    id int primary key default 1 check (id = 1),
    rates jsonb not null default '{"USD": 61.61, "EUR": 70.5, "GBP": 82}',
    vat_pct numeric not null default 12,
    -- Who approves, by the quotation's GP: under gp_floor, approvers_low; up to gp_review, approvers_mid; above it the
    -- quotation is approved when it is submitted
    gp_floor numeric not null default 15,
    gp_review numeric not null default 25,
    approvers_low text[] not null default '{jamesugarte@sjkguahan.com}',
    approvers_mid text[] not null default '{jamesugarte@sjkguahan.com}',
    validity_days int not null default 30,
    terms text not null default E'Payment: 50% down payment upon confirmation of order, 50% balance prior to delivery.\nDelivery: 6 to 10 weeks from confirmed order, subject to factory stock. Ex-warehouse Manila; delivery outside Metro Manila is quoted separately.\nPrices are in Philippine Peso and include 12% VAT.',
    warranty text not null default 'Manufacturer''s standard warranty. Parts and service support from SJK-Guahan Inc.',
    updated_by text,
    updated_at timestamptz
);
insert into public.gm_pricing (id) values (1) on conflict (id) do nothing;

create or replace function public.gm_stamp() returns trigger
language plpgsql as $$
begin
    new.updated_by := lower(auth.jwt() ->> 'email');
    new.updated_at := now();
    return new;
end $$;
drop trigger if exists gm_parts_stamp on public.gm_parts;
create trigger gm_parts_stamp before insert or update on public.gm_parts for each row execute function public.gm_stamp();
drop trigger if exists gm_brand_pricing_stamp on public.gm_brand_pricing;
create trigger gm_brand_pricing_stamp before insert or update on public.gm_brand_pricing for each row execute function public.gm_stamp();
drop trigger if exists gm_pricing_stamp on public.gm_pricing;
create trigger gm_pricing_stamp before insert or update on public.gm_pricing for each row execute function public.gm_stamp();

-- ---------- Quotations ----------
create sequence if not exists public.gm_quotation_no;
create table if not exists public.gm_quotations (
    id bigint generated always as identity primary key,
    reference text not null unique default ('GMQ-' || lpad(nextval('public.gm_quotation_no')::text, 5, '0')),
    inquiry_id bigint references public.gm_inquiries (id) on delete set null,
    status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'returned', 'sent')),
    customer jsonb not null default '{}',        -- { name, organization, email, phone, address }
    title text not null default '',
    -- [{ part_id, brand, pn, description, kind, qty, currency, cost, landed_pct, local_php, price_php, manual }]
    -- price_php is the unit price, VAT inclusive; manual means a person typed it instead of the GP working it out
    lines jsonb not null default '[]',
    rates jsonb not null default '{}',           -- the exchange rates it was priced with, from gm_pricing
    vat_pct numeric not null default 12,
    discount_php numeric not null default 0 check (discount_php >= 0),
    notes text not null default '',
    terms text not null default '',
    warranty text not null default '',
    validity_days int not null default 30,
    approvers text[] not null default '{}',
    review_note text not null default '',
    prepared_by text,
    created_at timestamptz not null default now(),
    updated_by text,
    updated_at timestamptz,
    submitted_by text,
    submitted_at timestamptz,
    reviewed_by text,
    reviewed_at timestamptz,
    sent_by text,
    sent_at timestamptz
);
create index if not exists gm_quotations_inquiry on public.gm_quotations (inquiry_id);

-- One line's landed cost per unit, in pesos (net of VAT)
create or replace function public.gm_line_landed(l jsonb, rates jsonb) returns numeric
language sql immutable as $$
    select round(coalesce((l ->> 'cost')::numeric, 0)
        * case when coalesce(l ->> 'currency', 'PHP') = 'PHP' then 1 else coalesce((rates ->> (l ->> 'currency'))::numeric, 0) end
        * (1 + coalesce((l ->> 'landed_pct')::numeric, 0) / 100)
        + coalesce((l ->> 'local_php')::numeric, 0), 2)
$$;

-- A quotation's gross profit in %, after any discount
create or replace function public.gm_quotation_margin(q public.gm_quotations) returns numeric
language sql immutable as $$
    with t as (
        select coalesce(sum(coalesce((l ->> 'price_php')::numeric, 0) * coalesce((l ->> 'qty')::numeric, 1)), 0) as price,
               coalesce(sum(public.gm_line_landed(l, q.rates) * coalesce((l ->> 'qty')::numeric, 1)), 0) as cost
        from jsonb_array_elements(q.lines) as l
    )
    select case when price - q.discount_php <= 0 then 0
        else ((price - q.discount_php) / (1 + q.vat_pct / 100) - cost) / ((price - q.discount_php) / (1 + q.vat_pct / 100)) * 100 end
    from t
$$;

create or replace function public.gm_quotation_approvers(margin numeric) returns text[]
language sql stable security definer set search_path = public as $$
    select case
        when round(margin, 2) < p.gp_floor then p.approvers_low
        when round(margin, 2) <= p.gp_review then p.approvers_mid
        else '{}'::text[]
    end
    from public.gm_pricing p where p.id = 1
$$;

-- Before it is submitted: a cost on every line (cost 0 only on a free line), at least one line, and a discount no
-- more than the total. Runs before gm_quotations_workflow (triggers run in name order).
create or replace function public.gm_quotation_check() returns trigger
language plpgsql as $$
begin
    if jsonb_array_length(new.lines) = 0 then raise exception 'Add at least one line before submitting'; end if;
    if exists (select 1 from jsonb_array_elements(new.lines) as l
        where l ->> 'cost' is null
            or ((l ->> 'cost')::numeric <= 0 and coalesce((l ->> 'price_php')::numeric, 0) > 0)) then
        raise exception 'Every line needs its cost before the quotation is submitted';
    end if;
    if new.discount_php > (select coalesce(sum(coalesce((l ->> 'price_php')::numeric, 0) * coalesce((l ->> 'qty')::numeric, 1)), 0)
        from jsonb_array_elements(new.lines) as l) then
        raise exception 'The discount is more than the total';
    end if;
    return new;
end $$;
drop trigger if exists gm_quotations_check on public.gm_quotations;
create trigger gm_quotations_check before update on public.gm_quotations
    for each row when (old.status in ('draft', 'returned') and new.status = 'submitted')
    execute function public.gm_quotation_check();

-- The workflow: draft -> submitted -> approved (by GP, above) -> sent, or submitted -> returned -> draft. Changing a
-- submitted or approved quotation takes it back to draft, so a changed price is approved again. A sent quotation no
-- longer changes. The exchange rates are the price manager's: a quotation keeps the ones it was created with.
create or replace function public.gm_quotation_workflow() returns trigger
language plpgsql as $$
declare
    who text := lower(auth.jwt() ->> 'email');
    role text := public.staff_role();
    changed boolean;
begin
    if role is null or role = 'marketing' then raise exception 'Only sales and pricing staff can change quotations'; end if;
    if tg_op = 'INSERT' then
        if role = 'pricing' then raise exception 'Sales prepares quotations'; end if;
        if new.status <> 'draft' then raise exception 'A new quotation starts as a draft'; end if;
        select p.rates, p.vat_pct into new.rates, new.vat_pct from public.gm_pricing p where p.id = 1;
        new.approvers := '{}'; new.review_note := '';
        new.prepared_by := who; new.created_at := now();
        new.updated_by := who; new.updated_at := now();
        new.submitted_by := null; new.submitted_at := null; new.reviewed_by := null; new.reviewed_at := null;
        new.sent_by := null; new.sent_at := null;
        return new;
    end if;
    if old.status = 'sent' then
        -- Its request being deleted only unlinks it
        if old.inquiry_id is not null and new.inquiry_id is null then new := old; new.inquiry_id := null; return new; end if;
        raise exception 'This quotation was sent to the customer and can no longer change';
    end if;
    -- Stamps and rates are the trigger's
    new.reference := old.reference; new.prepared_by := old.prepared_by; new.created_at := old.created_at;
    new.submitted_by := old.submitted_by; new.submitted_at := old.submitted_at;
    new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    new.sent_by := old.sent_by; new.sent_at := old.sent_at;
    new.approvers := old.approvers; new.rates := old.rates; new.vat_pct := old.vat_pct;
    changed := (new.customer, new.title, new.lines, new.discount_php, new.notes, new.terms, new.warranty, new.validity_days, new.inquiry_id)
        is distinct from (old.customer, old.title, old.lines, old.discount_php, old.notes, old.terms, old.warranty, old.validity_days, old.inquiry_id);
    if new.status in ('approved', 'returned') and new.status <> old.status then
        -- Approve or return: only the approvers set when it was submitted, whatever their role
        if old.status <> 'submitted' then raise exception 'Only a submitted quotation can be approved or returned'; end if;
        if not (who = any(old.approvers)) then raise exception 'At this GP, only % can approve or return this quotation', array_to_string(old.approvers, ' or '); end if;
        if changed then raise exception 'Approve or return the quotation as it was submitted'; end if;
        new.reviewed_by := who; new.reviewed_at := now();
        new.updated_by := who; new.updated_at := now();
        return new;
    end if;
    if role = 'pricing' then raise exception 'Sales prepares quotations; the price manager only approves or returns them'; end if;
    if new.status = old.status then
        if changed and old.status in ('submitted', 'approved') then new.status := 'draft'; end if;
        new.review_note := old.review_note;
    elsif new.status = 'submitted' then
        if old.status not in ('draft', 'returned') then raise exception 'Only a draft can be submitted'; end if;
        new.submitted_by := who; new.submitted_at := now();
        new.review_note := old.review_note;
        new.approvers := public.gm_quotation_approvers(public.gm_quotation_margin(new));
        if cardinality(new.approvers) = 0 then
            -- Above the review GP: submitting approves it
            new.status := 'approved'; new.reviewed_by := who; new.reviewed_at := now(); new.review_note := '';
        end if;
    elsif new.status = 'sent' then
        if old.status <> 'approved' then raise exception 'Only an approved quotation can be sent'; end if;
        if changed then raise exception 'Send the quotation as it was approved'; end if;
        new.sent_by := who; new.sent_at := now();
        new.review_note := old.review_note;
    elsif new.status = 'draft' then
        new.review_note := old.review_note;
    else
        raise exception 'That status change is not allowed';
    end if;
    new.updated_by := who; new.updated_at := now();
    return new;
end $$;
drop trigger if exists gm_quotations_workflow on public.gm_quotations;
create trigger gm_quotations_workflow before insert or update on public.gm_quotations
    for each row execute function public.gm_quotation_workflow();

-- ---------- Who may read and change what ----------
alter table public.gm_parts enable row level security;
alter table public.gm_brand_pricing enable row level security;
alter table public.gm_pricing enable row level security;
alter table public.gm_quotations enable row level security;

grant select, insert, update, delete on public.gm_parts, public.gm_brand_pricing to authenticated;
grant select, update on public.gm_pricing to authenticated;
grant select, insert, update, delete on public.gm_quotations to authenticated;
grant usage on sequence public.gm_quotation_no to authenticated;
revoke all on public.gm_parts, public.gm_brand_pricing, public.gm_pricing, public.gm_quotations from anon;

do $$
declare t text;
begin
    foreach t in array array['gm_parts', 'gm_brand_pricing'] loop
        execute format('drop policy if exists %1$s_read on public.%1$s', t);
        execute format('create policy %1$s_read on public.%1$s for select to authenticated using (public.staff_role() in (''master'', ''pricing'', ''sales''))', t);
        execute format('drop policy if exists %1$s_write on public.%1$s', t);
        execute format('create policy %1$s_write on public.%1$s for all to authenticated using (public.staff_role() in (''master'', ''pricing'')) with check (public.staff_role() in (''master'', ''pricing''))', t);
    end loop;
end $$;

drop policy if exists gm_pricing_read on public.gm_pricing;
create policy gm_pricing_read on public.gm_pricing for select to authenticated using (public.staff_role() in ('master', 'pricing', 'sales'));
drop policy if exists gm_pricing_write on public.gm_pricing;
create policy gm_pricing_write on public.gm_pricing for update to authenticated
    using (public.staff_role() in ('master', 'pricing')) with check (public.staff_role() in ('master', 'pricing'));

drop policy if exists gm_quotations_read on public.gm_quotations;
create policy gm_quotations_read on public.gm_quotations for select to authenticated using (public.staff_role() in ('master', 'pricing', 'sales'));
drop policy if exists gm_quotations_insert on public.gm_quotations;
create policy gm_quotations_insert on public.gm_quotations for insert to authenticated with check (public.staff_role() in ('master', 'sales'));
drop policy if exists gm_quotations_update on public.gm_quotations;
create policy gm_quotations_update on public.gm_quotations for update to authenticated
    using (public.staff_role() in ('master', 'pricing', 'sales')) with check (public.staff_role() in ('master', 'pricing', 'sales'));
drop policy if exists gm_quotations_delete on public.gm_quotations;
create policy gm_quotations_delete on public.gm_quotations for delete to authenticated using (public.staff_role() = 'master');

notify pgrst, 'reload schema';
