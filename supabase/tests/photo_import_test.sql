-- ============================================================
-- Test fase 11 T1: jatah baca foto harian dan commit hasil foto. ROLLBACK.
-- Jalankan sebagai postgres (SQL editor, psql, atau MCP execute_sql).
-- ============================================================
begin;

create function pg_temp.check(p_ok boolean, p_msg text)
returns void language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'GAGAL: %', p_msg; end if;
end;
$$;

-- Harus error dengan SQLSTATE tertentu
create function pg_temp.expect_error(p_sql text, p_msg text, p_state text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlstate <> p_state then
      raise exception 'GAGAL: % (error %, harusnya %: %)', p_msg, sqlstate, p_state, sqlerrm;
    end if;
    return;
  end;
  raise exception 'GAGAL: % (tidak error)', p_msg;
end;
$$;
grant execute on all functions in schema pg_temp to authenticated, anon;

-- Batas kecil supaya tes pendek; hitungan app hari ini dikosongkan dulu
set local lock_timeout = '3s';
update private.daily_limits set max_per_day = 5 where name = 'photo_user';
update private.daily_limits set max_per_day = 8 where name = 'photo_app';
delete from private.ai_usage_app;

do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_book uuid;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
    (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@test.local', '{"display_name":"Ana"}'),
    (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'budi@test.local', '{"display_name":"Budi"}');
  select id into v_book from public.books where created_by = v_a;
  perform set_config('test.a', v_a::text, false);
  perform set_config('test.b', v_b::text, false);
  perform set_config('test.book', v_book::text, false);
  perform set_config('test.acc', (select id::text from public.accounts where book_id = v_book limit 1), false);
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.a'), 'role', 'authenticated')::text, true);

-- ---------- jatah: 5 per user, 8 untuk seluruh app ----------
-- Semua atau tidak sama sekali
select pg_temp.check(
  (select granted and blocked_by is null and quota_left = 2 from public.take_photo_quota(3)),
  'tiga foto, sisa 2');
select pg_temp.check(
  (select not granted and blocked_by = 'user' and quota_left = 2 from public.take_photo_quota(3)),
  'jatah tinggal 2: tiga foto ditolak semua');
select pg_temp.check((select count from public.ai_usage) = 3, 'penolakan tidak membakar jatah user');
select pg_temp.check(
  (select granted and quota_left = 0 from public.take_photo_quota(2)), 'dua foto terakhir');
select pg_temp.check(
  (select not granted and blocked_by = 'user' and quota_left = 0 from public.take_photo_quota(1)),
  'jatah user habis');

-- Jatah tidak bisa direset atau dikurangi user
select pg_temp.expect_error('update public.ai_usage set count = 0', 'update ai_usage ditolak', '42501');
select pg_temp.expect_error('delete from public.ai_usage', 'delete ai_usage ditolak', '42501');
select pg_temp.expect_error('truncate public.ai_usage', 'truncate ai_usage ditolak', '42501');
select pg_temp.expect_error(
  'insert into public.ai_usage (day, count) values (current_date + 1, 0)', 'insert ai_usage ditolak', '42501');
select pg_temp.expect_error('select public.ai_refund_quota()', 'pengembalian jatah sudah tidak ada', '42883');
select pg_temp.expect_error('select * from public.take_photo_quota(-5)', 'jumlah negatif ditolak', '22023');
select pg_temp.expect_error('select * from public.take_photo_quota(0)', 'jumlah nol ditolak', '22023');
select pg_temp.expect_error('select * from public.take_photo_quota(null)', 'jumlah kosong ditolak', '22023');
select pg_temp.expect_error('select * from private.daily_limits', 'batas tidak bisa dibaca user', '42501');
select pg_temp.expect_error(
  'update private.daily_limits set max_per_day = 1000', 'batas tidak bisa diubah user', '42501');
select pg_temp.expect_error('update private.ai_usage_app set count = 0', 'hitungan app tidak bisa direset', '42501');
-- Fungsi lama untuk kode server lama: angka batas dari pemanggil diabaikan
select pg_temp.check(public.ai_take_quota(1000) = -1, 'p_limit dari pemanggil tidak dipercaya');
select pg_temp.check((select count from public.ai_usage) = 5, 'hitungan user tetap 5');

-- User lain punya jatah sendiri, tapi berbagi jatah app (sisa 3 dari 8)
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.b'), 'role', 'authenticated')::text, true);
select pg_temp.check(
  (select not granted and blocked_by = 'app' and quota_left = 3 from public.take_photo_quota(4)),
  'jatah app kurang: ditolak dengan alasan app');
select pg_temp.check((select count from public.ai_usage) = 0, 'penolakan app tidak membakar jatah user');
select pg_temp.check(
  (select granted and quota_left = 0 from public.take_photo_quota(3)), 'sisa jatah app terpakai');
select pg_temp.check(
  (select not granted and blocked_by = 'app' and quota_left = 0 from public.take_photo_quota(1)),
  'jatah app habis walau jatah user masih ada');
select pg_temp.check((select count(*) from public.ai_usage) = 1, 'hanya baris sendiri yang terlihat');

-- Tanpa login
select set_config('request.jwt.claims', '{}', true);
select pg_temp.expect_error('select * from public.take_photo_quota(1)', 'tanpa login ditolak', '42501');
set local role anon;
select pg_temp.expect_error('select * from public.take_photo_quota(1)', 'anon ditolak', '42501');
select pg_temp.expect_error('select * from public.ai_usage', 'anon tidak bisa membaca pemakaian', '42501');

reset role;
select pg_temp.check((select count from private.ai_usage_app) = 8, 'hitungan app persis 8');
set local role authenticated;

-- ---------- commit hasil foto ----------
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.a'), 'role', 'authenticated')::text, true);
select pg_temp.check(
  (public.commit_bank_import(current_setting('test.book')::uuid, jsonb_build_object(
    'kind', 'photo', 'filename', 'struk.jpg', 'transactions', jsonb_build_array(
      jsonb_build_object('occurred_at', '2026-10-20T12:00:00+07:00', 'type', 'expense', 'amount', 25000,
        'account_id', current_setting('test.acc'), 'note', 'Kopi', 'dedupe_key', 'ph:satu'),
      -- Kunci mutasi bank tidak diterima di impor foto
      jsonb_build_object('occurred_at', '2026-10-20T12:00:00+07:00', 'type', 'expense', 'amount', 1,
        'account_id', current_setting('test.acc'), 'dedupe_key', 'bk:lain')
    ))) ->> 'inserted')::int = 1,
  'satu baris foto tersimpan');
select pg_temp.check(
  (select t.source = 'ocr' and b.source = 'photo' from public.transactions t
   join public.import_batches b on b.id = t.import_batch_id where t.dedupe_key = 'ph:satu'),
  'batch photo dengan transaksi ocr');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
