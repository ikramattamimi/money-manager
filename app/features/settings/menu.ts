/*
 * Mulai 768px Lainnya dan Akun tampil dua kolom: menu atau daftar akun menetap
 * di kiri, halaman yang dibuka tampil di kanannya (layouts/app.vue). Beberapa
 * halaman bisa dibuka dari keduanya; kolom kirinya mengikuti asalnya. Fungsi
 * murni supaya bisa diuji.
 */

/** Isi kolom kiri */
export type Pane = 'more' | 'accounts';

const clean = (path: string) => path.replace(/\/+$/, '') || '/';

const under = (p: string, root: string) => p === root || p.startsWith(`${root}/`);

/** Kolom kiri untuk `path`; `from` = kolom kiri halaman sebelumnya. null = selebar layar */
export function paneOf(path: string, from: Pane | null = null): Pane | null {
  const p = clean(path);
  if (p === '/more') return 'more';
  if (p === '/accounts') return 'accounts';
  // Grup, total, dan rincian akun juga dibuka dari Lainnya
  if (under(p, '/accounts')) return from ?? 'accounts';
  // Ganti buku juga dibuka dari Akun
  if (under(p, '/settings/books')) return from ?? 'more';
  if (p.startsWith('/settings/')) return 'more';
  // Budget milik Statistik, kecuali dibuka dari Lainnya
  if (under(p, '/stats/budget')) return from === 'more' ? 'more' : null;
  return null;
}

const ROOTS: Record<Pane, readonly RegExp[]> = {
  more: [
    /^\/accounts\/(groups|totals)$/,
    /^\/stats\/budget$/,
    /^\/settings\/(books|import\/history)$/,
  ],
  accounts: [/^\/accounts(\/[^/]+)?$/, /^\/settings\/books$/],
};

/** Halaman yang dibuka langsung dari kolom kiri: tidak perlu tombol kembali */
export function isPaneRoot(path: string, pane: Pane | null): boolean {
  return !!pane && ROOTS[pane].some((r) => r.test(clean(path)));
}

/**
 * Baris menu yang disorot untuk halaman yang terbuka: tujuan terpanjang yang
 * menjadi awalan rutenya. /more sendiri menampilkan Gaya & warna di kanan.
 */
export function activeMenu(path: string, targets: readonly string[]): string | null {
  const p = clean(path) === '/more' ? '/settings/appearance' : clean(path);
  return (
    targets
      .filter((t) => p === t || p.startsWith(`${t}/`))
      .sort((a, b) => b.length - a.length)[0] ?? null
  );
}
