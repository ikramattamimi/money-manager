-- ============================================================
-- Test period_net_extras: selisih Statistik + biaya transfer + koreksi +
-- reimburse beda periode = perubahan saldo semua akun.
-- Satu transaksi yang di-ROLLBACK. Jalankan sebagai postgres.
-- ============================================================
begin;

create function pg_temp.check(p_ok boolean, p_msg text)
returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'GAGAL: %', p_msg; end if;
end;
$$;

-- Selisih Statistik + pembeda = perubahan saldo dari account_balances_at
create function pg_temp.balanced(p_book uuid, p_from timestamptz, p_to timestamptz)
returns boolean language sql as $$
  select
    (select coalesce(sum(total), 0) from public.category_breakdown(p_book, p_from, p_to, 'income'))
    - (select coalesce(sum(total), 0) from public.category_breakdown(p_book, p_from, p_to, 'expense'))
    + (select fees + adjustments + offsets from public.period_net_extras(p_book, p_from, p_to))
    = (select sum(inflow - outflow) from public.account_balances_at(p_book, array[p_from, p_to]));
$$;
grant execute on all functions in schema pg_temp to authenticated;

do $$
declare
  v_uid uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_book uuid;
  v_cash uuid;
  v_bank uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'net@test.local', '{}'),
    (v_other, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'lain@test.local', '{}');
  select id into v_book from public.books where created_by = v_uid;
  select id into v_cash from public.accounts where book_id = v_book limit 1;
  insert into public.accounts (book_id, group_id, name)
  select v_book, id, 'Bank' from public.account_groups where book_id = v_book and kind = 'bank'
  returning id into v_bank;

  insert into public.transactions (id, book_id, type, amount, account_id, note, occurred_at) values
    ('00000000-0000-0000-0000-0000000000b1', v_book, 'income', 10000000, v_bank, 'gaji', '2026-10-01 09:00+07'),
    ('00000000-0000-0000-0000-0000000000e1', v_book, 'expense', 200000, v_cash, 'berobat', '2026-10-05 12:00+07'),
    ('00000000-0000-0000-0000-0000000000e2', v_book, 'expense', 80000, v_cash, 'pinjam', '2026-10-06 12:00+07'),
    ('00000000-0000-0000-0000-0000000000a2', v_book, 'income', 80000, v_cash, 'dibayar', '2026-10-20 12:00+07'),
    ('00000000-0000-0000-0000-0000000000a1', v_book, 'income', 200000, v_bank, 'reimburse', '2026-11-03 12:00+07');
  insert into public.transactions (book_id, type, amount, fee, account_id, to_account_id, occurred_at)
  values (v_book, 'transfer', 3000000, 2500, v_bank, v_cash, '2026-10-12 10:00+07');
  insert into public.transactions (book_id, type, amount, account_id, is_adjustment, note, occurred_at) values
    (v_book, 'income', 70000, v_cash, true, 'Koreksi saldo', '2026-10-13 10:00+07'),
    (v_book, 'expense', 20000, v_cash, true, 'Koreksi saldo', '2026-10-14 10:00+07'),
    -- Tepat di batas akhir: milik November
    (v_book, 'expense', 999, v_cash, true, 'Koreksi saldo', '2026-11-01 00:00+07');

  perform set_config('test.uid', v_uid::text, false);
  perform set_config('test.other', v_other::text, false);
  perform set_config('test.book', v_book::text, false);
end;
$$;

select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.uid'), 'role', 'authenticated')::text, true);
set local role authenticated;

select public.set_income_offsets('00000000-0000-0000-0000-0000000000a1',
  '[{"expense_id":"00000000-0000-0000-0000-0000000000e1","amount":200000}]');
select public.set_income_offsets('00000000-0000-0000-0000-0000000000a2',
  '[{"expense_id":"00000000-0000-0000-0000-0000000000e2","amount":80000}]');

do $$
declare
  v_book uuid := current_setting('test.book')::uuid;
  v_oct timestamptz := '2026-10-01 00:00+07';
  v_nov timestamptz := '2026-11-01 00:00+07';
  v_dec timestamptz := '2026-12-01 00:00+07';
  r record;
begin
  select * into r from public.period_net_extras(v_book, v_oct, v_nov);
  perform pg_temp.check(r.fees = -2500, 'biaya transfer mengurangi saldo');
  perform pg_temp.check(r.adjustments = 50000, 'koreksi: +70.000 − 20.000, tanpa yang di batas akhir');
  perform pg_temp.check(r.offsets = -200000, 'reimburse belum masuk; kaitan sesama Oktober saling hapus');
  select * into r from public.period_net_extras(v_book, v_nov, v_dec);
  perform pg_temp.check(r.fees = 0 and r.adjustments = -999 and r.offsets = 200000,
    'November: uang pengganti masuk');

  perform pg_temp.check(pg_temp.balanced(v_book, v_oct, v_nov), 'Oktober cocok dengan saldo');
  perform pg_temp.check(pg_temp.balanced(v_book, v_nov, v_dec), 'November cocok dengan saldo');
  perform pg_temp.check(pg_temp.balanced(v_book, v_oct, v_dec), 'dua bulan cocok dengan saldo');

  select * into r from public.period_net_extras(v_book, '2020-01-01', '2020-02-01');
  perform pg_temp.check(r.fees = 0 and r.adjustments = 0 and r.offsets = 0, 'periode kosong = 0');
end;
$$;

-- Bukan anggota buku: RLS menyembunyikan semuanya
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.other'), 'role', 'authenticated')::text, true);
select pg_temp.check(
  (select fees = 0 and adjustments = 0 and offsets = 0 from public.period_net_extras(
    current_setting('test.book')::uuid, '2026-10-01 00:00+07', '2026-11-01 00:00+07')),
  'bukan anggota tidak melihat apa pun');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
