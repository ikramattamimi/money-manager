-- Budget mingguan dan tahunan di samping bulanan. Satu kategori boleh punya
-- ketiganya sekaligus; masing-masing dihitung sendiri.
--
-- start_on = kunci awal periode:
--   weekly  : hari Senin
--   monthly : tanggal 1 bulan namanya (tanggal awal bulan buku tetap berlaku)
--   yearly  : 1 Januari (tahun = periode Januari s.d. Desember buku itu)

-- Tipe diganti, bukan ADD VALUE: nilai baru dari ADD VALUE tidak bisa dipakai
-- di transaksi yang sama (fungsi di bawah dan tesnya memerlukannya).
create type public.budget_period_new as enum ('weekly', 'monthly', 'yearly');
alter table public.budgets alter column period drop default;
alter table public.budgets
  alter column period type public.budget_period_new
  using period::text::public.budget_period_new;
drop type public.budget_period;
alter type public.budget_period_new rename to budget_period;
alter table public.budgets alter column period set default 'monthly';

-- Kunci periode p_n langkah setelah periode yang memuat kunci p_start
create function private.budget_key(p_period public.budget_period, p_start date, p_n integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select case p_period::text
    when 'weekly' then (date_trunc('week', p_start::timestamp) + p_n * interval '1 week')::date
    when 'yearly' then (date_trunc('year', p_start::timestamp) + p_n * interval '1 year')::date
    else (date_trunc('month', p_start::timestamp) + p_n * interval '1 month')::date
  end;
$$;

-- Saat periode dengan kunci p_key dimulai (WIB). Minggu tidak mengikuti
-- tanggal awal bulan buku; bulan dan tahun mengikutinya.
create function private.budget_from(p_period public.budget_period, p_key date, p_day integer)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case p_period::text
    when 'weekly' then p_key::timestamp at time zone 'Asia/Jakarta'
    else private.period_start(p_key, p_day)
  end;
$$;

revoke all on function private.budget_key(public.budget_period, date, integer) from public, anon;
revoke all on function private.budget_from(public.budget_period, date, integer) from public, anon;
grant execute on function private.budget_key(public.budget_period, date, integer) to authenticated;
grant execute on function private.budget_from(public.budget_period, date, integer) to authenticated;

-- Budget sejenis yang berlaku di periode yang memuat p_start, beserta
-- pemakaiannya. Aturan sama dengan budget_status: berlaku sejak start_on sampai
-- ada baris lebih baru, induk menghitung subkategorinya, carry_over membawa
-- sisa satu periode sebelumnya.
create function public.budget_period_status(
  p_book_id uuid,
  p_period public.budget_period,
  p_start date
)
returns table (
  budget_id uuid,
  category_id uuid,
  amount bigint,
  carried bigint,
  spent bigint,
  carry_over boolean,
  start_on date
)
language sql
stable
security invoker
set search_path = public
as $$
  with keys as (
    select
      private.budget_key(p_period, p_start, -1) as prev,
      private.budget_key(p_period, p_start, 0) as cur,
      private.budget_key(p_period, p_start, 1) as next,
      private.book_start_day(p_book_id) as day
  ),
  bounds as (
    select
      k.prev,
      k.cur,
      private.budget_from(p_period, k.prev, k.day) as prev_from,
      private.budget_from(p_period, k.cur, k.day) as cur_from,
      private.budget_from(p_period, k.next, k.day) as cur_to
    from keys k
  ),
  effective as (
    select distinct on (b.category_id) b.*
    from public.budgets b, bounds
    where b.book_id = p_book_id and b.period = p_period and b.start_on <= bounds.cur
    order by b.category_id, b.start_on desc
  ),
  effective_prev as (
    select distinct on (b.category_id) b.*
    from public.budgets b, bounds
    where b.book_id = p_book_id and b.period = p_period and b.start_on <= bounds.prev
    order by b.category_id, b.start_on desc
  ),
  spending as (
    select
      t.occurred_at >= bounds.cur_from as is_current,
      coalesce(c.parent_id, c.id) as root_id,
      t.category_id,
      t.amount - coalesce(o.linked, 0) as amount
    from public.transactions t
    left join public.categories c on c.id = t.category_id
    left join private.offsets_by_tx(p_book_id) o on o.id = t.id
    cross join bounds
    where t.book_id = p_book_id
      and t.type = 'expense'
      and not t.is_adjustment
      and t.occurred_at >= bounds.prev_from
      and t.occurred_at < bounds.cur_to
  ),
  spent_by as (
    select
      e.id,
      coalesce(sum(s.amount) filter (where s.is_current), 0)::bigint as this_period,
      coalesce(sum(s.amount) filter (where not s.is_current), 0)::bigint as last_period
    from effective e
    left join spending s
      on e.category_id is null
      or s.category_id = e.category_id
      or s.root_id = e.category_id
    group by e.id
  )
  select
    e.id,
    e.category_id,
    e.amount,
    case
      when e.carry_over and p.id is not null
      then greatest(p.amount - sb.last_period, 0)
      else 0
    end::bigint,
    sb.this_period,
    e.carry_over,
    e.start_on
  from effective e
  join spent_by sb on sb.id = e.id
  left join effective_prev p on p.category_id is not distinct from e.category_id;
$$;

-- App versi lama masih memanggil ini: hanya budget bulanan
create or replace function public.budget_status(p_book_id uuid, p_year integer, p_month integer)
returns table (
  budget_id uuid,
  category_id uuid,
  amount bigint,
  carried bigint,
  spent bigint,
  carry_over boolean,
  start_on date
)
language sql
stable
security invoker
set search_path = public
as $$
  select * from public.budget_period_status(p_book_id, 'monthly', make_date(p_year, p_month, 1));
$$;

-- Grafik rincian budget: p_count periode berurutan mulai dari yang memuat
-- p_start, dengan nominal yang berlaku (0 = belum ada) dan pengeluarannya.
create function public.budget_trend(
  p_book_id uuid,
  p_period public.budget_period,
  p_start date,
  p_count integer,
  p_category_id uuid default null
)
returns table (start_on date, amount bigint, spent bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with days as (
    select private.book_start_day(p_book_id) as day
  ),
  slots as (
    select
      k.key,
      private.budget_from(p_period, k.key, days.day) as from_at,
      private.budget_from(p_period, private.budget_key(p_period, k.key, 1), days.day) as to_at
    from days,
      generate_series(0, least(greatest(p_count, 1), 60) - 1) n,
      lateral (select private.budget_key(p_period, p_start, n) as key) k
  ),
  tx as (
    select t.occurred_at, t.amount - coalesce(o.linked, 0) as amount
    from public.transactions t
    left join public.categories c on c.id = t.category_id
    left join private.offsets_by_tx(p_book_id) o on o.id = t.id
    where t.book_id = p_book_id
      and t.type = 'expense'
      and not t.is_adjustment
      and t.occurred_at >= (select min(from_at) from slots)
      and t.occurred_at < (select max(to_at) from slots)
      and (p_category_id is null or t.category_id = p_category_id or c.parent_id = p_category_id)
  )
  select
    s.key,
    coalesce((
      select b.amount
      from public.budgets b
      where b.book_id = p_book_id
        and b.period = p_period
        and b.category_id is not distinct from p_category_id
        and b.start_on <= s.key
      order by b.start_on desc
      limit 1
    ), 0)::bigint,
    coalesce(sum(tx.amount), 0)::bigint
  from slots s
  left join tx on tx.occurred_at >= s.from_at and tx.occurred_at < s.to_at
  group by s.key
  order by s.key;
$$;

revoke all on function public.budget_period_status(uuid, public.budget_period, date) from public, anon;
revoke all on function public.budget_trend(uuid, public.budget_period, date, integer, uuid) from public, anon;
grant execute on function public.budget_period_status(uuid, public.budget_period, date) to authenticated;
grant execute on function public.budget_trend(uuid, public.budget_period, date, integer, uuid) to authenticated;
