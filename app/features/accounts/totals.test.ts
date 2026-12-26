import { describe, expect, it } from 'vitest';
import type { MonthBalance } from './months';
import { monthAt, monthIndex, seriesOf, sumsOf, windowEnd, windowLabel } from './totals';

const ix = (year: number, month: number) => monthIndex({ year, month });

describe('nomor urut bulan', () => {
  it('bolak-balik, termasuk Desember dan Januari', () => {
    for (const m of [
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ])
      expect(monthAt(monthIndex(m))).toEqual(m);
    expect(ix(2027, 1) - ix(2026, 12)).toBe(1);
  });
});

describe('jendela 12 bulan grafik', () => {
  const now = ix(2027, 1);
  it('di bulan Januari tetap berisi setahun penuh', () => {
    expect(windowEnd(now, now)).toBe(now);
    expect(windowEnd(ix(2026, 2), now)).toBe(now);
    expect(windowLabel(now)).toBe('2026–27');
  });
  it('bulan yang lebih lama pindah halaman per 12 bulan', () => {
    expect(windowEnd(ix(2026, 1), now)).toBe(ix(2026, 1));
    expect(windowEnd(ix(2025, 2), now)).toBe(ix(2026, 1));
    expect(windowEnd(ix(2025, 1), now)).toBe(ix(2025, 1));
  });
  it('bulan mendatang jadi ujung grafik', () => {
    expect(windowEnd(ix(2027, 4), now)).toBe(ix(2027, 4));
  });
  it('Januari sampai Desember ditulis satu tahun saja', () => {
    expect(windowLabel(ix(2026, 12))).toBe('2026');
  });
});

describe('jumlah total', () => {
  it('saldo minus dihitung sebagai liabilitas', () => {
    expect(sumsOf([500, -200, 0, -50])).toEqual({ assets: 500, debts: 250 });
    expect(sumsOf([])).toEqual({ assets: 0, debts: 0 });
  });
  it('deret per bulan menjumlah akunnya; akun tanpa data dihitung 0', () => {
    const row = (end: number): MonthBalance => ({
      year: 2026,
      month: 1,
      start: 0,
      end,
      inflow: 0,
      outflow: 0,
    });
    const by = new Map([
      ['a', [row(100), row(150)]],
      ['b', [row(-40), row(-10)]],
      ['c', [row(999), row(999)]],
    ]);
    expect(seriesOf(['a', 'b', 'baru'], by, 2)).toEqual([60, 140]);
  });
});
