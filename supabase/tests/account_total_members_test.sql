-- ============================================================
-- Test keanggotaan akun di total (account_total_members): satu akun boleh masuk
-- beberapa total, RPC ringkasan mengikuti keanggotaan, dan menghapus total ikut
-- menghapus keanggotaannya. Satu transaksi yang di-ROLLBACK.
-- Jalankan sebagai postgres (SQL editor, psql, atau MCP execute_sql).
-- ============================================================
begin;

create function pg_temp.check(p_ok boolean, p_msg text)
returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'GAGAL: %', p_msg; end if;
end;
$$;
grant execute on all functions in schema pg_temp to authenticated, anon;

do $$
declare
  v_a uuid := gen_random_uuid();
  v_book uuid;
  v_acc1 uuid;
  v_acc2 uuid;
  v_tot1 uuid;
  v_tot2 uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@test.local', '{"display_name":"Ana"}');
  select id into v_book from public.books where created_by = v_a;
  select id into v_acc1 from public.accounts where book_id = v_book order by sort limit 1;

  -- Akun kedua (dibuat sebelum ada total, jadi tanpa keanggotaan otomatis)
  insert into public.accounts (book_id, group_id, name)
    select v_book, group_id, 'Tabungan' from public.accounts where id = v_acc1
    returning id into v_acc2;

  insert into public.account_totals (book_id, name, sort) values (v_book, 'Uang bulanan', 0) returning id into v_tot1;
  insert into public.account_totals (book_id, name, sort) values (v_book, 'Investasi', 1) returning id into v_tot2;

  -- acc1 ikut DUA total sekaligus, acc2 satu total
  insert into public.account_total_members (account_id, total_id, book_id) values
    (v_acc1, v_tot1, v_book),
    (v_acc1, v_tot2, v_book),
    (v_acc2, v_tot1, v_book);

  insert into public.transactions (book_id, type, occurred_at, amount, account_id) values
    (v_book, 'expense', '2026-11-10 10:00+07', 30000, v_acc1);

  perform set_config('test.a', v_a::text, false);
  perform set_config('test.book', v_book::text, false);
  perform set_config('test.tot1', v_tot1::text, false);
  perform set_config('test.tot2', v_tot2::text, false);
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.a'), 'role', 'authenticated')::text, true);

select pg_temp.check(
  (select count(*) from public.account_total_members
   where book_id = current_setting('test.book')::uuid) = 3,
  'satu akun boleh ada di beberapa total');

-- Ringkasan per total: transaksi acc1 ikut dihitung di KEDUA total
select pg_temp.check(
  (select expense from public.months_overview(
     current_setting('test.book')::uuid, 2026, current_setting('test.tot1')::uuid)
   where month = 11) = 30000,
  'months_overview total 1 menghitung transaksi acc1');
select pg_temp.check(
  (select expense from public.months_overview(
     current_setting('test.book')::uuid, 2026, current_setting('test.tot2')::uuid)
   where month = 11) = 30000,
  'months_overview total 2 juga menghitung transaksi acc1');
select pg_temp.check(
  (select expense from public.years_overview(
     current_setting('test.book')::uuid, current_setting('test.tot2')::uuid)
   where year = 2026) = 30000,
  'years_overview mengikuti keanggotaan');

-- Menghapus total ikut menghapus keanggotaannya
delete from public.account_totals where id = current_setting('test.tot2')::uuid;
select pg_temp.check(
  (select count(*) from public.account_total_members
   where total_id = current_setting('test.tot2')::uuid) = 0,
  'hapus total menghapus keanggotaan');

-- Tamu (anon) tidak boleh membaca keanggotaan
set local role anon;
select pg_temp.check(
  (select count(*) from public.account_total_members) = 0,
  'anon tidak membaca keanggotaan');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
