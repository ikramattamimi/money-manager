-- ============================================================
-- Satu akun boleh masuk ke banyak total sekaligus.
--
-- Sebelumnya tiap akun hanya punya satu total (accounts.total_id). Sekarang
-- keanggotaan disimpan di tabel sendiri (account_total_members), jadi satu akun
-- bisa ikut beberapa total (mis. "Uang bulanan" dan "Investasi").
--
-- accounts.total_id dibuang; total yang dipakai ditentukan lewat tabel anggota.
-- accounts.include_in_total tetap ada sebagai saklar lama ("sertakan di total
-- aset") yang dipakai saat buku belum punya total buatan sendiri.
-- ============================================================

create table public.account_total_members (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  total_id uuid not null,
  book_id uuid not null references public.books (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (account_id, total_id),
  foreign key (account_id, book_id)
    references public.accounts (id, book_id) on delete cascade,
  foreign key (total_id, book_id)
    references public.account_totals (id, book_id) on delete cascade
);
create index account_total_members_total_id_idx
  on public.account_total_members (total_id, book_id);

alter table public.account_total_members enable row level security;
create policy "account_total_members: anggota bisa membaca" on public.account_total_members
  for select to authenticated using (private.is_book_member(book_id));
create policy "account_total_members: owner/editor bisa menambah" on public.account_total_members
  for insert to authenticated with check (private.can_edit_book(book_id));
create policy "account_total_members: owner/editor bisa menghapus" on public.account_total_members
  for delete to authenticated using (private.can_edit_book(book_id));

-- Data lama: keanggotaan dari accounts.total_id
insert into public.account_total_members (account_id, total_id, book_id)
select a.id, a.total_id, a.book_id
from public.accounts a
where a.total_id is not null;

-- Akun baru (termasuk dari impor) masuk ke total pertama buku itu, seperti dulu
create or replace function private.account_default_total()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.book_id is null then
    return new;
  end if;
  insert into public.account_total_members (account_id, total_id, book_id)
  select new.id, t.id, new.book_id
  from public.account_totals t
  where t.book_id = new.book_id
  order by t.sort, t.created_at
  limit 1;
  return new;
end;
$$;

-- Trigger lama (before insert) menulis accounts.total_id; ganti dengan after insert
-- yang mengisi tabel anggota.
drop trigger if exists accounts_default_total on public.accounts;
create trigger accounts_default_total after insert on public.accounts
  for each row execute function private.account_default_total();

-- total_id tidak dipakai lagi (FK ikut terhapus bersama kolomnya)
alter table public.accounts drop column total_id;

-- ------------------------------------------------------------
-- Ringkasan bulanan/tahunan: total = keanggotaan (bisa banyak akun per total,
-- satu akun boleh di beberapa total).
-- ------------------------------------------------------------
create or replace function public.months_overview(
  p_book_id uuid,
  p_year integer,
  p_total_id uuid default null
)
returns table (month integer, income bigint, expense bigint, tx_count integer)
language sql
stable
security invoker
set search_path = public
as $$
  with s as (select private.book_start_day(p_book_id) as day),
  acc as (
    select m.account_id as id from public.account_total_members m
    where m.book_id = p_book_id and m.total_id = p_total_id
  )
  select
    extract(month from private.period_key(t.occurred_at, s.day))::integer as month,
    coalesce(sum(t.amount - coalesce(o.linked, 0)) filter (where t.type = 'income' and not t.is_adjustment), 0)::bigint,
    coalesce(sum(t.amount - coalesce(o.linked, 0)) filter (where t.type = 'expense' and not t.is_adjustment), 0)::bigint,
    count(*)::integer
  from public.transactions t
  cross join s
  left join private.offsets_by_tx(p_book_id) o on o.id = t.id
  where t.book_id = p_book_id
    and t.occurred_at >= private.period_start(make_date(p_year, 1, 1), s.day)
    and t.occurred_at < private.period_start(make_date(p_year + 1, 1, 1), s.day)
    and (
      p_total_id is null
      or t.account_id in (select id from acc)
      or t.to_account_id in (select id from acc)
    )
  group by 1
  order by 1;
$$;

create or replace function public.years_overview(p_book_id uuid, p_total_id uuid default null)
returns table (year integer, income bigint, expense bigint, tx_count integer)
language sql
stable
security invoker
set search_path = public
as $$
  with s as (select private.book_start_day(p_book_id) as day),
  acc as (
    select m.account_id as id from public.account_total_members m
    where m.book_id = p_book_id and m.total_id = p_total_id
  )
  select
    extract(year from private.period_key(t.occurred_at, s.day))::integer as year,
    coalesce(sum(t.amount - coalesce(o.linked, 0)) filter (where t.type = 'income' and not t.is_adjustment), 0)::bigint,
    coalesce(sum(t.amount - coalesce(o.linked, 0)) filter (where t.type = 'expense' and not t.is_adjustment), 0)::bigint,
    count(*)::integer
  from public.transactions t
  cross join s
  left join private.offsets_by_tx(p_book_id) o on o.id = t.id
  where t.book_id = p_book_id
    and (
      p_total_id is null
      or t.account_id in (select id from acc)
      or t.to_account_id in (select id from acc)
    )
  group by 1
  order by 1 desc;
$$;

revoke all on function public.months_overview(uuid, integer, uuid) from public, anon;
revoke all on function public.years_overview(uuid, uuid) from public, anon;
grant execute on function public.months_overview(uuid, integer, uuid) to authenticated;
grant execute on function public.years_overview(uuid, uuid) to authenticated;
