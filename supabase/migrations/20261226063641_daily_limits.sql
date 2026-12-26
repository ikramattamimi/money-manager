-- ============================================================
-- Batas harian yang tidak bisa diakali user: baca foto AI dan email undangan.
--
-- * Angka batas ada di private.daily_limits. Schema private tidak diekspos lewat
--   API dan tabelnya tidak bisa dibaca atau diubah user. Ganti lewat SQL Editor:
--   update private.daily_limits set max_per_day = 50 where name = 'photo_user';
-- * Penghitung hanya ditulis fungsi SECURITY DEFINER di bawah, tidak bisa
--   dikurangi user, dan berganti tiap tanggal Asia/Jakarta.
-- * Penghitung yang terkait diambil bersama: kalau salah satu penuh, semuanya tetap.
--   Syarat batas ada di dalam UPDATE, jadi permintaan bersamaan menunggu kunci
--   baris lalu memeriksa angka terbaru.
-- ============================================================

create table private.daily_limits (
  name text primary key,
  max_per_day integer not null check (max_per_day >= 0)
);
insert into private.daily_limits (name, max_per_day) values
  ('photo_user', 30),
  ('photo_app', 100),
  ('photo_new_accounts', 40),
  ('invite_sender', 3),
  ('invite_recipient', 3);

-- Batas yang barisnya hilang dianggap 0 (tertutup), bukan tanpa batas
create function private.daily_limit(p_name text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select max_per_day from private.daily_limits where name = p_name), 0);
$$;

-- ------------------------------------------------------------
-- Baca foto AI
-- ------------------------------------------------------------

-- Dulu user boleh menulis barisnya sendiri, jadi jatahnya bisa direset
drop policy "ai_usage: milik sendiri" on public.ai_usage;
create policy "ai_usage: baca milik sendiri" on public.ai_usage
  for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on table public.ai_usage from public, anon, authenticated;
grant select on table public.ai_usage to authenticated;

-- Satu baris per hari untuk seluruh app. new_count = bagian dari count yang
-- dipakai akun baru; satu baris yang sama supaya keduanya terkunci bersama.
create table private.ai_usage_app (
  day date primary key,
  count integer not null default 0 check (count >= 0),
  new_count integer not null default 0 check (new_count between 0 and count)
);

-- Ambil jatah untuk p_photos foto sekaligus: semua atau tidak sama sekali.
-- * Tiap user punya batas sendiri, dan semua user berbagi batas app.
-- * Akun berumur di bawah 7 hari juga berbagi batas photo_new_accounts, supaya
--   akun yang baru dibuat tidak bisa menghabiskan jatah app. Umurnya dari
--   auth.users, yang tidak bisa diubah user; tanggal kosong dianggap akun baru.
-- * quota_left = foto yang masih bisa dibaca user ini hari ini: sisa terkecil
--   dari batas yang berlaku untuknya. blocked_by = batas dengan sisa itu:
--   'user', 'app', atau 'new_accounts'.
create function private.take_photo_quota(p_photos integer)
returns table (granted boolean, blocked_by text, quota_left integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_user_max integer := private.daily_limit('photo_user');
  v_app_max integer := private.daily_limit('photo_app');
  v_new_max integer := private.daily_limit('photo_new_accounts');
  v_is_new boolean;
  v_user_left integer;
  v_app_left integer;
  v_new_left integer;
  v_left integer;
  v_granted boolean;
begin
  if v_uid is null then
    raise exception 'Belum masuk' using errcode = '42501';
  end if;
  -- Tanpa ini, angka negatif akan mengembalikan jatah
  if p_photos is null or p_photos < 1 then
    raise exception 'Jumlah foto tidak valid' using errcode = '22023';
  end if;

  select u.created_at > now() - interval '7 days' into v_is_new
  from auth.users u where u.id = v_uid;
  v_is_new := coalesce(v_is_new, true);

  insert into public.ai_usage (user_id, day, count) values (v_uid, v_day, 0)
  on conflict (user_id, day) do nothing;
  insert into private.ai_usage_app (day, count) values (v_day, 0)
  on conflict (day) do nothing;

  update public.ai_usage u set count = u.count + p_photos
  where u.user_id = v_uid and u.day = v_day and u.count <= v_user_max - p_photos;
  v_granted := found;

  if v_granted then
    update private.ai_usage_app a
    set count = a.count + p_photos,
        new_count = a.new_count + case when v_is_new then p_photos else 0 end
    where a.day = v_day and a.count <= v_app_max - p_photos
      and (not v_is_new or a.new_count <= v_new_max - p_photos);
    if not found then
      -- Jatah bersama kurang: batalkan bagian user. Barisnya masih terkunci di
      -- transaksi ini, jadi angka sementara tidak pernah terlihat dari luar.
      update public.ai_usage u set count = u.count - p_photos
      where u.user_id = v_uid and u.day = v_day;
      v_granted := false;
    end if;
  end if;

  select greatest(v_user_max - u.count, 0) into v_user_left
  from public.ai_usage u where u.user_id = v_uid and u.day = v_day;
  select greatest(v_app_max - a.count, 0),
         -- Akun lama: null, dan least() melewati null
         case when v_is_new then greatest(v_new_max - a.new_count, 0) end
  into v_app_left, v_new_left
  from private.ai_usage_app a where a.day = v_day;
  v_left := least(v_user_left, v_app_left, v_new_left);

  return query select
    v_granted,
    case
      when v_granted then null
      when v_user_left = v_left then 'user'
      when v_app_left = v_left then 'app'
      else 'new_accounts'
    end,
    v_left;
end;
$$;

create function public.take_photo_quota(p_photos integer)
returns table (granted boolean, blocked_by text, quota_left integer)
language sql
security invoker
set search_path = public
as $$
  select * from private.take_photo_quota(p_photos);
$$;

-- Foto yang sudah dikirim ke AI tetap dihitung, jadi tidak ada pengembalian.
-- Kode server lama mengabaikan error dari panggilan ini.
drop function public.ai_refund_quota();

-- Sementara, untuk kode server lama yang masih berjalan sampai deploy berikutnya:
-- p_limit diabaikan, jatah tetap diambil dari penghitung baru. Hapus lewat
-- migration terpisah setelah kode baru terpasang.
create or replace function public.ai_take_quota(p_limit integer)
returns integer
language sql
security invoker
set search_path = public
as $$
  select case when q.granted then q.quota_left else -1 end from private.take_photo_quota(1) q;
$$;

-- ------------------------------------------------------------
-- Email undangan
-- ------------------------------------------------------------

-- Pengirim dan penerima dihitung terpisah: catatan pengirim ikut terhapus
-- bersama akunnya, sedangkan hitungan penerima tidak bisa dikosongkan dengan
-- menghapus akun pengirim. Tidak dihitung dari book_invites karena pemilik buku
-- bisa menghapus barisnya.
create table private.invite_email_senders (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);
create table private.invite_email_recipients (
  email text not null,
  day date not null,
  count integer not null default 0 check (count >= 0),
  primary key (email, day)
);

-- Ambil jatah satu email untuk undangan ini. Alamat dibaca dari baris undangan,
-- bukan dari pemanggil. blocked_by = 'sender' atau 'recipient' kalau ditolak.
create function private.take_invite_email_quota(p_invite_id uuid)
returns table (granted boolean, blocked_by text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_email text;
begin
  if v_uid is null then
    raise exception 'Belum masuk' using errcode = '42501';
  end if;

  -- Bukan pemilik dan undangan yang tidak ada dijawab sama
  select lower(trim(i.email)) into v_email
  from public.book_invites i
  where i.id = p_invite_id
    and i.accepted_at is null
    and i.expires_at > now()
    and private.is_book_owner(i.book_id);
  if not found then
    raise exception 'Undangan tidak ditemukan' using errcode = 'P0002';
  end if;
  -- Hanya alamat polos. "Nama <a@b.com>" juga diterima layanan email, jadi satu
  -- alamat bisa ditulis dengan banyak cara untuk melewati batas penerima.
  if v_email !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' then
    raise exception 'Alamat email undangan tidak valid' using errcode = '22023';
  end if;

  insert into private.invite_email_senders (user_id, day) values (v_uid, v_day)
  on conflict (user_id, day) do nothing;
  insert into private.invite_email_recipients (email, day) values (v_email, v_day)
  on conflict (email, day) do nothing;

  update private.invite_email_senders s set count = s.count + 1
  where s.user_id = v_uid and s.day = v_day
    and s.count < private.daily_limit('invite_sender');
  if not found then
    return query select false, 'sender'::text;
    return;
  end if;

  update private.invite_email_recipients r set count = r.count + 1
  where r.email = v_email and r.day = v_day
    and r.count < private.daily_limit('invite_recipient');
  if not found then
    update private.invite_email_senders s set count = s.count - 1
    where s.user_id = v_uid and s.day = v_day;
    return query select false, 'recipient'::text;
    return;
  end if;

  return query select true, null::text;
end;
$$;

create function public.take_invite_email_quota(p_invite_id uuid)
returns table (granted boolean, blocked_by text)
language sql
security invoker
set search_path = public
as $$
  select * from private.take_invite_email_quota(p_invite_id);
$$;

-- Alamat email adalah data pribadi dan hanya dibutuhkan pada harinya: catatan
-- hari sebelumnya dihapus setiap pukul 00.05 WIB (17.05 UTC).
create function private.purge_invite_email_counts()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from private.invite_email_senders where day < (now() at time zone 'Asia/Jakarta')::date;
  delete from private.invite_email_recipients where day < (now() at time zone 'Asia/Jakarta')::date;
$$;
select cron.schedule(
  'purge-invite-email-counts', '5 17 * * *', 'select private.purge_invite_email_counts()'
);

-- ------------------------------------------------------------
-- Hak akses
-- ------------------------------------------------------------
-- RLS tanpa policy: tetap tertutup walau suatu saat ada yang memberi grant
alter table private.daily_limits enable row level security;
alter table private.ai_usage_app enable row level security;
alter table private.invite_email_senders enable row level security;
alter table private.invite_email_recipients enable row level security;
revoke all on table
  private.daily_limits,
  private.ai_usage_app,
  private.invite_email_senders,
  private.invite_email_recipients
from public, anon, authenticated;

revoke all on function private.daily_limit(text) from public, anon, authenticated;
revoke all on function private.purge_invite_email_counts() from public, anon, authenticated;

revoke all on function private.take_photo_quota(integer) from public, anon;
revoke all on function public.take_photo_quota(integer) from public, anon;
revoke all on function private.take_invite_email_quota(uuid) from public, anon;
revoke all on function public.take_invite_email_quota(uuid) from public, anon;
grant execute on function private.take_photo_quota(integer) to authenticated;
grant execute on function public.take_photo_quota(integer) to authenticated;
grant execute on function private.take_invite_email_quota(uuid) to authenticated;
grant execute on function public.take_invite_email_quota(uuid) to authenticated;
