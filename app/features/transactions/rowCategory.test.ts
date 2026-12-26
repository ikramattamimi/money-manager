import { describe, expect, it } from 'vitest';
import { rowCategory } from './rowCategory';

describe('rowCategory', () => {
  it('menulis induk dan sub untuk transaksi bercatatan', () => {
    expect(rowCategory('Beli kopi', 'Makan', 'Kopi')).toBe('Makan › Kopi');
    expect(rowCategory('Beli kopi', 'Makan', '')).toBe('Makan');
  });

  it('tidak mengulang nama yang sudah jadi judul', () => {
    expect(rowCategory('Kopi', 'Makan', 'Kopi')).toBe('Makan');
    expect(rowCategory('Makan', 'Makan', '')).toBe('');
  });
});
