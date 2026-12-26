-- ============================================================
-- Test batas email undangan: per pengirim, per penerima lintas pengirim,
-- dan penghitung yang tidak bisa disentuh user. ROLLBACK.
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

create function pg_temp.login(p_user text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', current_setting('test.' || p_user),
    'email', p_user || '@test.local', 'role', 'authenticated')::text, true);
end;
$$;

-- Buat undangan dari buku milik user, lalu ambil jatah emailnya.
-- Hasil: 'ok', 'sender', atau 'recipient'.
create function pg_temp.send(p_user text, p_email text)
returns text language plpgsql as $$
declare
  v_invite public.book_invites;
  v_quota record;
begin
  perform pg_temp.login(p_user);
  v_invite := public.create_invite(current_setting('test.book_' || p_user)::uuid, p_email, 'viewer');
  perform set_config('test.invite', v_invite.id::text, false);
  select * into v_quota from public.take_invite_email_quota(v_invite.id);
  return case when v_quota.granted then 'ok' else v_quota.blocked_by end;
end;
$$;
grant execute on all functions in schema pg_temp to authenticated, anon;

set local lock_timeout = '3s';
update private.daily_limits set max_per_day = 3 where name in ('invite_sender', 'invite_recipient');

do $$
declare
  v_name text;
  v_id uuid;
begin
  foreach v_name in array array['ana', 'budi', 'cici'] loop
    v_id := gen_random_uuid();
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data) values
      (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_name || '@test.local', '{}');
    perform set_config('test.' || v_name, v_id::text, false);
    perform set_config('test.book_' || v_name,
      (select id::text from public.books where created_by = v_id), false);
  end loop;
end;
$$;

set local role authenticated;

-- ---------- batas penerima, digabung dari semua pengirim ----------
select pg_temp.check(pg_temp.send('ana', 'korban@test.local') = 'ok', 'email pertama ke korban');
select pg_temp.check(pg_temp.send('ana', '  KORBAN@Test.local ') = 'ok', 'email kedua, alamat dinormalkan');
select pg_temp.check(pg_temp.send('budi', 'korban@test.local') = 'ok', 'email ketiga dari pengirim lain');
select pg_temp.check(pg_temp.send('budi', 'Korban@test.local') = 'recipient', 'email keempat ditolak: batas penerima');
select pg_temp.check(pg_temp.send('cici', 'korban@test.local') = 'recipient', 'pengirim baru pun ditolak');
-- Ditolak karena penerima tidak membakar jatah pengirim: cici masih punya 3
select pg_temp.check(pg_temp.send('cici', 'satu@test.local') = 'ok', 'cici 1');
select pg_temp.check(pg_temp.send('cici', 'dua@test.local') = 'ok', 'cici 2');
select pg_temp.check(pg_temp.send('cici', 'tiga@test.local') = 'ok', 'cici 3');

-- ---------- batas pengirim ----------
select pg_temp.check(pg_temp.send('cici', 'empat@test.local') = 'sender', 'email keempat ditolak: batas pengirim');
select pg_temp.check(
  exists (select 1 from public.book_invites where id = current_setting('test.invite')::uuid),
  'undangan tetap ada walau emailnya ditolak');
-- Menghapus undangan tidak mengembalikan jatah
delete from public.book_invites where book_id = current_setting('test.book_cici')::uuid;
select pg_temp.check(pg_temp.send('cici', 'lima@test.local') = 'sender', 'hapus undangan tidak mereset jatah');

-- ---------- hanya pemilik buku, hanya undangan yang masih berlaku ----------
select pg_temp.login('ana');
select pg_temp.expect_error(
  format('select * from public.take_invite_email_quota(%L)', current_setting('test.invite')),
  'undangan milik buku orang lain ditolak', 'P0002');
select pg_temp.expect_error(
  format('select * from public.take_invite_email_quota(%L)', gen_random_uuid()),
  'undangan yang tidak ada ditolak', 'P0002');
insert into public.book_invites (book_id, email, expires_at)
values (current_setting('test.book_ana')::uuid, 'lama@test.local', now() - interval '1 day');
select pg_temp.expect_error(
  format('select * from public.take_invite_email_quota(%L)',
    (select id from public.book_invites where email = 'lama@test.local')),
  'undangan kedaluwarsa ditolak', 'P0002');
-- Alamat berbungkus nama sampai ke kotak surat yang sama, jadi tidak boleh
-- dihitung sebagai alamat lain. Baris ini bisa dibuat langsung lewat API.
insert into public.book_invites (book_id, email)
values (current_setting('test.book_ana')::uuid, 'halo <korban@test.local>'),
       (current_setting('test.book_ana')::uuid, 'korban@test.local,lain@test.local');
select pg_temp.expect_error(
  format('select * from public.take_invite_email_quota(%L)', i.id), 'alamat tidak polos ditolak: ' || i.email, '22023')
from public.book_invites i
where i.book_id = current_setting('test.book_ana')::uuid and (i.email like '%<%' or i.email like '%,%');

-- ---------- penghitung tertutup ----------
select pg_temp.expect_error('select * from private.invite_email_recipients', 'catatan penerima tertutup', '42501');
select pg_temp.expect_error('select * from private.invite_email_senders', 'catatan pengirim tertutup', '42501');
select pg_temp.expect_error('delete from private.invite_email_senders', 'hapus catatan ditolak', '42501');
select pg_temp.expect_error('update private.invite_email_recipients set count = 0', 'ubah catatan ditolak', '42501');
select pg_temp.expect_error('select private.purge_invite_email_counts()', 'pembersihan bukan untuk user', '42501');
set local role anon;
select pg_temp.expect_error(
  format('select * from public.take_invite_email_quota(%L)', gen_random_uuid()), 'anon ditolak', '42501');

-- ---------- data pribadi ----------
reset role;
-- Akun pengirim dihapus: catatannya ikut hilang, hitungan penerima tetap
delete from auth.users where id = current_setting('test.cici')::uuid;
select pg_temp.check(
  not exists (select 1 from private.invite_email_senders where user_id = current_setting('test.cici')::uuid),
  'catatan pengirim ikut terhapus');
select pg_temp.check(
  (select count from private.invite_email_recipients where email = 'korban@test.local') = 3,
  'hitungan penerima tidak kosong walau pengirim menghapus akunnya');
-- Catatan hari sebelumnya dibersihkan, hari ini tetap
insert into private.invite_email_recipients (email, day, count)
values ('kemarin@test.local', (now() at time zone 'Asia/Jakarta')::date - 1, 1);
insert into private.invite_email_senders (user_id, day, count)
values (current_setting('test.ana')::uuid, (now() at time zone 'Asia/Jakarta')::date - 1, 1);
select private.purge_invite_email_counts();
select pg_temp.check(
  not exists (select 1 from private.invite_email_recipients where email = 'kemarin@test.local')
  and (select count(*) from private.invite_email_senders where user_id = current_setting('test.ana')::uuid) = 1
  and exists (select 1 from private.invite_email_recipients where email = 'korban@test.local'),
  'hanya catatan lama yang dibersihkan');

select 'SEMUA TEST LOLOS' as hasil;
rollback;
