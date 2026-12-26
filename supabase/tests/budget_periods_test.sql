-- ============================================================
-- Test budget mingguan, bulanan, dan tahunan: budget_period_status,
-- budget_trend, dan budget_status (app lama). Transaksi di-ROLLBACK.
-- Jalankan sebagai postgres (SQL editor, psql, atau MCP execute_sql).
-- ============================================================
begin;

create function pg_temp.check(p_ok boolean, p_msg text)
returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'GAGAL: %', p_msg; end if;
end;
$$;
grant execute on all functions in schema pg_temp to authenticated;

do $$
declare
  v_uid uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_book uuid;
  v_cash uuid;
  v_food uuid;
  v_coffee uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'budget@test.local', '{}'),
    (v_other, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'budget2@test.local', '{}');
  select id into v_book from public.books where created_by = v_uid;
  select id into v_cash from public.accounts where book_id = v_book limit 1;
  select id into v_food from public.categories where book_id = v_book and name = 'Makan & Minum' and parent_id is null;
  select id into v_coffee from public.categories where book_id = v_book and name = 'Kopi';

  -- Minggu 21–27 Des 2026 (Senin–Minggu) dan sekitarnya
  insert into public.transactions (book_id, type, amount, account_id, category_id, occurred_at) values
    (v_book, 'expense', 30000, v_cash, v_food, '2026-12-20 23:59+07'),   -- minggu sebelumnya
    (v_book, 'expense', 10000, v_cash, v_food, '2026-12-21 00:00+07'),
    (v_book, 'expense', 5000, v_cash, v_coffee, '2026-12-27 23:59+07'),
    (v_book, 'expense', 7000, v_cash, v_food, '2026-12-28 00:00+07'),    -- minggu 28 Des – 3 Jan
    (v_book, 'expense', 900, v_cash, v_food, '2027-01-01 00:00+07'),     -- minggu sama, tahun baru
    (v_book, 'expense', 400000, v_cash, v_food, '2025-12-31 23:59+07');  -- tahun 2025
  insert into public.transactions (book_id, type, amount, account_id, is_adjustment, occurred_at)
  values (v_book, 'expense', 999000, v_cash, true, '2026-12-22 10:00+07');

  insert into public.budgets (book_id, category_id, amount, period, start_on, carry_over) values
    (v_book, v_food, 50000, 'weekly', '2026-12-14', true),
    (v_book, v_food, 80000, 'weekly', '2026-12-28', true),
    (v_book, v_food, 200000, 'monthly', '2026-12-01', false),
    (v_book, v_food, 1000000, 'yearly', '2025-01-01', true),
    (v_book, null, 3000000, 'yearly', '2026-01-01', false);

  perform set_config('test.uid', v_uid::text, false);
  perform set_config('test.other', v_other::text, false);
  perform set_config('test.book', v_book::text, false);
  perform set_config('test.food', v_food::text, false);
end;
$$;

select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.uid'), 'role', 'authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_book uuid := current_setting('test.book')::uuid;
  v_food uuid := current_setting('test.food')::uuid;
  r record;
begin
  -- ---------- mingguan ----------
  perform pg_temp.check(
    (select count(*) from public.budget_period_status(v_book, 'weekly', '2026-12-21')) = 1,
    'mingguan tidak tercampur bulanan/tahunan');
  select * into r from public.budget_period_status(v_book, 'weekly', '2026-12-21');
  perform pg_temp.check(r.amount = 50000 and r.spent = 15000, 'Senin 00.00 s.d. Minggu 23.59, sub ikut');
  perform pg_temp.check(r.carried = 20000, 'sisa minggu lalu 50.000 - 30.000');
  select * into r from public.budget_period_status(v_book, 'weekly', '2026-12-24');
  perform pg_temp.check(r.spent = 15000, 'tanggal di tengah minggu = minggu yang sama');
  select * into r from public.budget_period_status(v_book, 'weekly', '2026-12-28');
  perform pg_temp.check(r.amount = 80000 and r.spent = 7900, 'nominal baru, minggu lintas tahun utuh');
  perform pg_temp.check(r.carried = 35000, 'sisa minggu lalu memakai nominal lama');
  perform pg_temp.check(
    not exists (select 1 from public.budget_period_status(v_book, 'weekly', '2026-12-07')),
    'belum berlaku sebelum start_on');

  -- ---------- bulanan, termasuk RPC lama ----------
  select * into r from public.budget_period_status(v_book, 'monthly', '2026-12-01');
  perform pg_temp.check(r.amount = 200000 and r.spent = 52000, 'bulanan Desember');
  perform pg_temp.check(
    (select count(*) = 1 and min(amount) = 200000 from public.budget_status(v_book, 2026, 12)),
    'budget_status (app lama) hanya bulanan');

  -- ---------- tahunan ----------
  select * into r from public.budget_period_status(v_book, 'yearly', '2026-01-01') where category_id = v_food;
  perform pg_temp.check(r.spent = 52000 and r.carried = 600000, 'tahunan 2026, sisa 2025 dibawa');
  select * into r from public.budget_period_status(v_book, 'yearly', '2026-01-01') where category_id is null;
  perform pg_temp.check(r.amount = 3000000 and r.spent = 52000, 'budget total tahunan');

  -- ---------- grafik ----------
  perform pg_temp.check(
    (select string_agg(start_on || ':' || amount || '/' || spent, ',' order by start_on)
     from public.budget_trend(v_book, 'weekly', '2026-12-07', 4, v_food))
      = '2026-12-07:0/0,2026-12-14:50000/30000,2026-12-21:50000/15000,2026-12-28:80000/7900',
    'grafik mingguan');
  perform pg_temp.check(
    (select string_agg(start_on || ':' || amount || '/' || spent, ',' order by start_on)
     from public.budget_trend(v_book, 'yearly', '2025-01-01', 2, v_food))
      = '2025-01-01:1000000/400000,2026-01-01:1000000/52000',
    'grafik tahunan');
  perform pg_temp.check(
    (select string_agg(t.spent::text, ',' order by t.start_on)
     from public.budget_trend(v_book, 'monthly', '2026-01-01', 12, v_food) t)
      = (select string_agg(m.expense::text, ',' order by m.month)
         from public.monthly_trend(v_book, 2026, 12, 12, v_food) m),
    'grafik bulanan = monthly_trend');
end;
$$;

-- Awal bulan 25: tahun 2026 = 25 Des 2025 – 24 Des 2026; minggu tidak berubah
reset role;
update public.books set month_start_day = 25 where id = current_setting('test.book')::uuid;
set local role authenticated;
select pg_temp.check(
  (select spent from public.budget_period_status(current_setting('test.book')::uuid, 'yearly', '2026-01-01')
   where category_id is null) = 440000,
  'tahunan mengikuti awal bulan buku');
select pg_temp.check(
  (select spent from public.budget_period_status(current_setting('test.book')::uuid, 'weekly', '2026-12-21')) = 15000,
  'mingguan tetap Senin–Minggu');

-- Bukan anggota buku
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.other'), 'role', 'authenticated')::text, true);
select pg_temp.check(
  not exists (select 1 from public.budget_period_status(current_setting('test.book')::uuid, 'weekly', '2026-12-21')),
  'bukan anggota tidak melihat budget');
select pg_temp.check(
  (select sum(amount + spent) from public.budget_trend(current_setting('test.book')::uuid, 'weekly', '2026-12-07', 4)) = 0,
  'bukan anggota tidak melihat grafik');

reset role;
select pg_temp.check(
  not has_function_privilege('anon', 'public.budget_period_status(uuid, public.budget_period, date)', 'execute')
  and not has_function_privilege('anon', 'public.budget_trend(uuid, public.budget_period, date, integer, uuid)', 'execute'),
  'anon tidak boleh memanggil');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
