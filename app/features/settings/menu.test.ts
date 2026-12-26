import { describe, expect, it } from 'vitest';
import { activeMenu, isPaneRoot, paneOf } from './menu';

describe('paneOf', () => {
  it('Lainnya dan halaman pengaturan ditemani menu Lainnya', () => {
    for (const p of ['/more', '/more/', '/settings/lock', '/settings/books/abc'])
      expect(paneOf(p)).toBe('more');
  });

  it('Akun, rincian, grup, dan total ditemani daftar akun', () => {
    for (const p of ['/accounts', '/accounts/abc', '/accounts/groups', '/accounts/totals'])
      expect(paneOf(p)).toBe('accounts');
  });

  it('halaman bersama mengikuti kolom kiri asalnya', () => {
    for (const p of ['/accounts/groups', '/accounts/totals', '/accounts/abc', '/stats/budget/c1'])
      expect(paneOf(p, 'more')).toBe('more');
    expect(paneOf('/settings/books', 'accounts')).toBe('accounts');
    expect(paneOf('/settings/books/abc', 'accounts')).toBe('accounts');
  });

  it('membuka tab utama mengganti kolom kiri', () => {
    expect(paneOf('/accounts', 'more')).toBe('accounts');
    expect(paneOf('/more', 'accounts')).toBe('more');
    expect(paneOf('/settings/import', 'accounts')).toBe('more');
  });

  it('tab lain selebar layar, juga budget dari Statistik', () => {
    for (const p of ['/', '/stats', '/stats/category/c1', '/settingsx'])
      expect(paneOf(p, 'more')).toBeNull();
    expect(paneOf('/stats/budget')).toBeNull();
    expect(paneOf('/stats/budget', 'accounts')).toBeNull();
  });
});

describe('isPaneRoot', () => {
  it('tujuan langsung dari kolom kiri tanpa tombol kembali', () => {
    expect(isPaneRoot('/accounts', 'accounts')).toBe(true);
    expect(isPaneRoot('/accounts/abc', 'accounts')).toBe(true);
    expect(isPaneRoot('/accounts/groups/', 'more')).toBe(true);
    expect(isPaneRoot('/stats/budget', 'more')).toBe(true);
    expect(isPaneRoot('/settings/import/history', 'more')).toBe(true);
  });

  it('halaman yang lebih dalam tetap bisa kembali', () => {
    expect(isPaneRoot('/accounts/abc', 'more')).toBe(false);
    expect(isPaneRoot('/stats/budget/c1', 'more')).toBe(false);
    expect(isPaneRoot('/settings/books/abc', 'accounts')).toBe(false);
    expect(isPaneRoot('/accounts/abc', null)).toBe(false);
  });
});

describe('activeMenu', () => {
  const targets = [
    '/settings/books',
    '/settings/appearance',
    '/settings/import',
    '/settings/import/history',
  ];

  it('/more menyorot Gaya & warna', () => {
    expect(activeMenu('/more', targets)).toBe('/settings/appearance');
  });

  it('memilih tujuan yang paling rinci', () => {
    expect(activeMenu('/settings/import/history', targets)).toBe('/settings/import/history');
    expect(activeMenu('/settings/import/realbyte', targets)).toBe('/settings/import');
    expect(activeMenu('/settings/books/abc', targets)).toBe('/settings/books');
  });

  it('tidak menyorot apa pun kalau tidak ada yang cocok', () => {
    expect(activeMenu('/settings/importir', targets)).toBeNull();
  });
});
