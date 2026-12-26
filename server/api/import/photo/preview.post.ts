import { z } from 'zod';
import type { BankPreview, ParsedStatement, PhotoReadResult } from '#shared/types/bank';
import { buildPreview } from '../../../utils/bankPreview';
import { mergePhotoRows, readImageWithClaude, toBase64, toStatementRows } from '../../../utils/ocr';
import { photoQuotaMessage, takePhotoQuota } from '../../../utils/quota';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Foto per permintaan: cukup untuk satu sesi belanja atau beberapa layar riwayat */
const MAX_PHOTOS = 10;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const fieldsSchema = z.object({
  bookId: z.uuid('Buku tidak valid'),
  accountId: z.uuid('Pilih akun untuk transaksi di foto ini'),
});

const fail = (statusMessage: string, statusCode = 400) =>
  createError({ statusCode, statusMessage });

const todayWib = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);

const messageOf = (error: unknown) =>
  (error as { statusMessage?: string })?.statusMessage || 'Foto tidak bisa dibaca.';

// Satu atau beberapa foto struk/screenshot → Claude membaca tiap foto → baris
// digabung (yang tumpang tindih dibuang) → draf yang dicocokkan dengan buku.
// Hanya dipanggil dari tombol "Baca dengan AI" (tindakan eksplisit user).
// Gambar hanya ada di memori selama request ini; tidak disimpan.
export default defineEventHandler(async (event): Promise<BankPreview> => {
  const db = supabaseForUser(event);
  const config = useRuntimeConfig(event);
  if (!config.anthropicApiKey)
    throw fail('Baca foto belum diaktifkan di server ini (kunci API belum diisi).', 503);

  const length = Number(getHeader(event, 'content-length') ?? 0);
  if (length > MAX_PHOTOS * MAX_IMAGE_BYTES + 64 * 1024)
    throw fail('Foto terlalu besar (maksimal 5 MB per foto).', 413);
  const form = await readMultipartFormData(event);
  const files = form?.filter((part) => part.name === 'file' && part.filename) ?? [];
  if (!files.length) throw fail('Pilih foto struk atau screenshot riwayat.');
  if (files.length > MAX_PHOTOS) throw fail(`Maksimal ${MAX_PHOTOS} foto sekali baca.`);
  const images = files.map((file) => {
    if (file.data.byteLength > MAX_IMAGE_BYTES)
      throw fail(`Foto ${file.filename} terlalu besar (maksimal 5 MB).`, 413);
    const mediaType = TYPES.find((t) => t === file.type);
    if (!mediaType) throw fail(`Foto ${file.filename} harus JPG, PNG, atau WebP.`);
    return { name: file.filename || 'foto.jpg', data: new Uint8Array(file.data), mediaType };
  });

  const text = (name: string) => form?.find((part) => part.name === name)?.data.toString('utf8');
  const fields = fieldsSchema.safeParse({ bookId: text('bookId'), accountId: text('accountId') });
  if (!fields.success) throw fail(fields.error.issues[0]?.message ?? 'Isian tidak valid.');
  const { bookId, accountId } = fields.data;

  // Jatah harian (per user, seluruh app, dan akun baru) diambil untuk semua foto
  // sekaligus sebelum memanggil AI. Foto yang sudah dikirim tetap dihitung walau
  // gagal dibaca, karena biayanya sudah keluar.
  const quota = await takePhotoQuota(db, images.length);
  if (!quota.granted) throw fail(photoQuotaMessage(quota), 429);

  const today = todayWib();
  const settled = await Promise.allSettled(
    images.map((image) =>
      readImageWithClaude({
        apiKey: config.anthropicApiKey,
        model: config.ocrModel || 'claude-haiku-5-5',
        image: { data: toBase64(image.data), mediaType: image.mediaType },
        today,
      }),
    ),
  );

  const photos: PhotoReadResult[] = [];
  const lists = settled.map((s, i) => {
    const name = images[i]!.name;
    if (s.status === 'rejected') {
      photos.push({ name, rows: 0, error: messageOf(s.reason) });
      return [];
    }
    const rows = toStatementRows(s.value, today);
    photos.push({
      name,
      rows: rows.length,
      error: rows.length
        ? null
        : s.value.kind === 'other'
          ? 'Sepertinya bukan struk atau riwayat transaksi.'
          : 'Tidak ada transaksi yang terbaca.',
    });
    return rows;
  });

  const rows = mergePhotoRows(lists);
  if (!rows.length) {
    // Satu foto: pesan aslinya (status HTTP-nya ikut); beberapa foto: ringkas
    const [only] = settled;
    if (settled.length === 1 && only?.status === 'rejected') throw only.reason;
    throw fail(
      settled.length > 1
        ? 'Tidak ada transaksi yang terbaca di foto-foto ini.'
        : `Foto ini: ${photos[0]!.error!.toLowerCase()}`,
    );
  }

  const dates = rows.map((r) => r.date).sort();
  const parsed: ParsedStatement = {
    bank: 'photo',
    holder: '',
    accountNumber: null,
    period: { from: dates[0]!, to: dates[dates.length - 1]! },
    rows,
    declared: null,
  };
  const preview = await buildPreview(db, {
    bookId,
    accountId,
    parsed,
    filename: images.length === 1 ? images[0]!.name : `${images.length} foto`,
    keyPrefix: 'ph',
  });
  return { ...preview, quotaLeft: quota.quota_left, photos };
});
