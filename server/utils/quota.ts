import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { dbError, type supabaseForUser } from './supabase';

// Jatah harian yang dihitung di database (migration *_daily_limits.sql). Angka
// batasnya juga di sana, supaya tidak bisa diatur dari pemanggil RPC.

const photoQuotaSchema = z.object({
  granted: z.boolean(),
  /** Jatah mana yang kurang: milik user, seluruh app, atau semua akun baru bersama */
  blocked_by: z.enum(['user', 'app', 'new_accounts']).nullable(),
  /** Foto yang masih bisa dibaca user ini hari ini */
  quota_left: z.number().int(),
});
export type PhotoQuota = z.infer<typeof photoQuotaSchema>;

const inviteEmailQuotaSchema = z.object({
  granted: z.boolean(),
  blocked_by: z.enum(['sender', 'recipient']).nullable(),
});
export type InviteEmailQuota = z.infer<typeof inviteEmailQuotaSchema>;

type UserClient = ReturnType<typeof supabaseForUser>;

/**
 * Klien dipakai tanpa tipe database karena RPC ini belum ada di
 * database.types.ts; bentuk hasilnya diperiksa zod. Setelah migration dipasang
 * dan `pnpm db:types` dijalankan, cast ini bisa dihapus.
 */
async function takeQuota<T>(
  db: UserClient,
  name: string,
  args: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<T> {
  const { data, error } = await (db as unknown as SupabaseClient).rpc(name, args).single();
  if (error) throw dbError(error);
  return schema.parse(data);
}

/** Ambil jatah untuk semua foto sekaligus, atau tidak sama sekali */
export const takePhotoQuota = (db: UserClient, photos: number) =>
  takeQuota(db, 'take_photo_quota', { p_photos: photos }, photoQuotaSchema);

/** Ambil jatah satu email undangan; alamat dan pemilik buku diperiksa database */
export const takeInviteEmailQuota = (db: UserClient, inviteId: string) =>
  takeQuota(db, 'take_invite_email_quota', { p_invite_id: inviteId }, inviteEmailQuotaSchema);

const PHOTO_QUOTA_OWNER = {
  user: 'Jatah baca fotomu',
  app: 'Jatah baca foto aplikasi',
  new_accounts: 'Jatah baca foto untuk akun baru',
} as const;

/** Pesan 429 saat jatah foto kurang */
export function photoQuotaMessage(quota: Pick<PhotoQuota, 'blocked_by' | 'quota_left'>): string {
  const whose = PHOTO_QUOTA_OWNER[quota.blocked_by ?? 'user'];
  return quota.quota_left > 0
    ? `${whose} hari ini tinggal ${quota.quota_left}. Kurangi fotonya atau coba lagi besok.`
    : `${whose} hari ini sudah habis. Coba lagi besok.`;
}
