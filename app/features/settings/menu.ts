/*
 * Mulai 768px menu Lainnya menetap di kolom kiri dan halaman pengaturan tampil
 * di kanannya (layouts/app.vue). Fungsi murni supaya bisa diuji.
 */

const clean = (path: string) => path.replace(/\/+$/, '') || '/';

/** Rute yang ditemani menu Lainnya di layar lebar */
export function isPanePath(path: string): boolean {
  const p = clean(path);
  return p === '/more' || p.startsWith('/settings/');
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
