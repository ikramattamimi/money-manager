-- ============================================================
-- Test period_account_net: jumlah semua akun = selisih Statistik.
-- Satu transaksi yang di-ROLLBACK. Jalankan sebagai postgres.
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

  insert into public.transactions (id, book_id, type, amount, account_id, occurred_at) values
    (gen_random_uuid(), v_book, 'income', 10000000, v_bank, '2026-10-01 09:00+07'),
    ('00000000-0000-0000-0000-0000000000e1', v_book, 'expense', 200000, v_cash, '2026-10-05 12:00+07'),
    (gen_random_uuid(), v_book, 'expense', 50000, v_cash, '2026-10-06 12:00+07'),
    ('00000000-0000-0000-0000-0000000000a1', v_book, 'income', 200000, v_bank, '2026-11-03 12:00+07');
  insert into public.transactions (book_id, type, amount, fee, account_id, to_account_id, occurred_at)
  values (v_book, 'transfer', 3000000, 2500, v_bank, v_cash, '2026-10-12 10:00+07');
  insert into public.transactions (book_id, type, amount, account_id, is_adjustment, occurred_at)
  values (v_book, 'income', 70000, v_cash, true, '2026-10-13 10:00+07');

  perform set_config('test.uid', v_uid::text, false);
  perform set_config('test.other', v_other::text, false);
  perform set_config('test.book', v_book::text, false);
  perform set_config('test.cash', v_cash::text, false);
  perform set_config('test.bank', v_bank::text, false);
end;
$$;

select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.uid'), 'role', 'authenticated')::text, true);
set local role authenticated;

-- Reimburse masuk di November untuk pengeluaran Oktober
select public.set_income_offsets('00000000-0000-0000-0000-0000000000a1',
  '[{"expense_id":"00000000-0000-0000-0000-0000000000e1","amount":200000}]');

do $$
declare
  v_book uuid := current_setting('test.book')::uuid;
  v_oct timestamptz := '2026-10-01 00:00+07';
  v_nov timestamptz := '2026-11-01 00:00+07';
begin
  perform pg_temp.check(
    (select net from public.period_account_net(v_book, v_oct, v_nov)
      where account_id = current_setting('test.bank')::uuid) = 7000000,
    'Bank: gaji − transfer keluar, tanpa biaya');
  perform pg_temp.check(
    (select net from public.period_account_net(v_book, v_oct, v_nov)
      where account_id = current_setting('test.cash')::uuid) = 2950000,
    'Tunai: transfer masuk − pengeluaran, tanpa koreksi dan yang diganti');
  perform pg_temp.check(
    (select sum(net) from public.period_account_net(v_book, v_oct, v_nov))
      = (select income - expense from public.months_overview(v_book, 2026) where month = 10),
    'jumlah semua akun = selisih bulan');
  perform pg_temp.check(
    not exists (select 1 from public.period_account_net(v_book, v_nov, '2026-12-01 00:00+07')),
    'reimburse yang dikaitkan penuh tidak dihitung');
end;
$$;

select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.other'), 'role', 'authenticated')::text, true);
select pg_temp.check(
  not exists (select 1 from public.period_account_net(
    current_setting('test.book')::uuid, '2026-10-01 00:00+07', '2026-11-01 00:00+07')),
  'bukan anggota tidak melihat apa pun');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
