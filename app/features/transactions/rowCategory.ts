/**
 * Kategori di baris kedua daftar transaksi: "Induk › Sub". Tanpa catatan,
 * judul barisnya sudah nama kategori, jadi cukup induknya (atau kosong).
 */
export function rowCategory(title: string, cat: string, sub: string): string {
  if (!sub) return title === cat ? '' : cat;
  return title === sub ? cat : `${cat} › ${sub}`;
}
