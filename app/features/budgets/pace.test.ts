import { describe, expect, it } from 'vitest';
import { budgetTotal, paceDays, paceLabel } from './pace';

const row = (category_id: string | null, limit: number, spent: number) => ({
  category_id,
  limit,
  spent,
});

describe('budgetTotal', () => {
  it('memakai budget total kalau ada', () => {
    expect(budgetTotal([row(null, 6_000_000, 4_186_000), row('a', 1_000_000, 900_000)])).toEqual({
      limit: 6_000_000,
      spent: 4_186_000,
      remaining: 1_814_000,
    });
  });

  it('menjumlahkan kategori kalau budget total belum diatur', () => {
    expect(budgetTotal([row('a', 1_000_000, 1_200_000), row('b', 500_000, 100_000)])).toEqual({
      limit: 1_500_000,
      spent: 1_300_000,
      remaining: 200_000,
    });
  });

  it('null kalau belum ada budget', () => {
    expect(budgetTotal([])).toBeNull();
  });
});

describe('paceDays', () => {
  const total = (limit: number, spent: number) => ({ limit, spent, remaining: limit - spent });

  it('positif saat uang terpakai lebih lambat dari hari', () => {
    // 4.186.000 dari 6.000.000 = jatah 22 hari, hari ini tanggal 26
    expect(paceDays(total(6_000_000, 4_186_000), 26, 31)).toBe(4);
  });

  it('negatif saat uang terpakai lebih cepat dari hari', () => {
    expect(paceDays(total(3_000_000, 2_000_000), 10, 30)).toBe(-10);
  });

  it('null di luar periode berjalan atau tanpa jatah', () => {
    expect(paceDays(total(3_000_000, 1_000_000), 0, 30)).toBeNull();
    expect(paceDays(total(0, 50_000), 10, 30)).toBeNull();
  });

  it('teksnya', () => {
    expect([4, -3, 0, null].map(paceLabel)).toEqual([
      'hemat 4 hari',
      'boros 3 hari',
      'pas jatah harian',
      '',
    ]);
  });
});
