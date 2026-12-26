import { describe, expect, it } from 'vitest';
import { activeMenu, isPanePath } from './menu';

describe('isPanePath', () => {
  it('Lainnya dan halaman pengaturan tampil dua kolom', () => {
    expect(isPanePath('/more')).toBe(true);
    expect(isPanePath('/more/')).toBe(true);
    expect(isPanePath('/settings/lock')).toBe(true);
    expect(isPanePath('/settings/books/abc')).toBe(true);
  });

  it('tab lain selebar layar', () => {
    expect(isPanePath('/')).toBe(false);
    expect(isPanePath('/accounts/groups')).toBe(false);
    expect(isPanePath('/settingsx')).toBe(false);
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
