import { describe, expect, it } from 'vitest';
import {
  chartRange,
  convertSlot,
  parseSlot,
  shiftSlot,
  slotBounds,
  slotLabel,
  slotOfStats,
  slotOn,
  slotProgress,
  slotShort,
  statsOfSlot,
  type BudgetSlot,
} from './period';

const week: BudgetSlot = { period: 'weekly', start: '2026-12-21' };
const month: BudgetSlot = { period: 'monthly', start: '2026-12-01' };
const year: BudgetSlot = { period: 'yearly', start: '2026-01-01' };

describe('periode budget', () => {
  it('kunci: Senin, tanggal 1, 1 Januari', () => {
    expect(slotOn('weekly', '2026-12-26')).toEqual(week);
    expect(slotOn('weekly', '2026-12-27')).toEqual(week);
    expect(slotOn('weekly', '2027-01-01').start).toBe('2026-12-28');
    expect(slotOn('monthly', '2026-12-26')).toEqual(month);
    expect(slotOn('yearly', '2026-12-26')).toEqual(year);
  });

  it('bulan dan tahun mengikuti awal bulan buku, minggu tidak', () => {
    expect(slotOn('monthly', '2026-12-26', 25).start).toBe('2027-01-01');
    expect(slotOn('yearly', '2026-12-26', 25).start).toBe('2027-01-01');
    expect(slotOn('weekly', '2026-12-26', 25)).toEqual(week);
  });

  it('bolak-balik dengan periode Statistik di semua awal bulan', () => {
    for (const day of [1, 10, 25, 31])
      for (const s of [week, month, year]) expect(slotOfStats(statsOfSlot(s, day), day)).toEqual(s);
  });

  it('rentang memakai periode di ujung akhirnya', () => {
    const range = { kind: 'range', anchor: '2026-12-26', from: '2026-10-01', to: '2026-12-26' };
    expect(slotOfStats(range as Parameters<typeof slotOfStats>[0])).toEqual(month);
  });

  it('geser melewati tahun', () => {
    expect(shiftSlot(week, 1).start).toBe('2026-12-28');
    expect(shiftSlot(month, 1).start).toBe('2027-01-01');
    expect(shiftSlot(month, 1, 25).start).toBe('2027-01-01');
    expect(shiftSlot(year, -1, 10).start).toBe('2025-01-01');
  });

  it('ganti jenis: tetap di hari ini, atau awal periode lama', () => {
    expect(convertSlot(month, 'weekly', 1, '2026-12-26')).toEqual(week);
    expect(convertSlot(year, 'monthly', 1, '2026-12-26')).toEqual(month);
    expect(convertSlot({ ...month, start: '2026-10-01' }, 'weekly', 1, '2026-12-26').start).toBe(
      '2026-09-28',
    );
    expect(convertSlot({ ...year, start: '2025-01-01' }, 'monthly', 25, '2026-12-26').start).toBe(
      '2025-01-01',
    );
  });

  it('batas dan label', () => {
    expect(slotBounds(week).from).toBe('2026-12-20T17:00:00.000Z');
    expect(slotBounds(week).to).toBe('2026-12-27T17:00:00.000Z');
    expect(slotLabel(month)).toBe('Desember 2026');
    expect(slotLabel(month, 25)).toBe('25 Nov – 24 Des');
    expect(slotLabel(year)).toBe('2026');
    expect([week, month, year].map(slotShort)).toEqual(['21 Des', 'Des', '2026']);
  });

  it('kemajuan periode menghitung hari ini penuh', () => {
    expect(slotProgress(week, 1, '2026-12-21')).toBeCloseTo(100 / 7);
    expect(slotProgress(week, 1, '2026-12-27')).toBeCloseTo(100);
    expect(slotProgress(week, 1, '2026-12-28')).toBeNull();
    expect(slotProgress(year, 1, '2026-12-31')).toBeCloseTo(100);
  });

  it('kolom grafik', () => {
    expect(chartRange(month, 2026)).toEqual({ start: '2026-01-01', count: 12 });
    expect(chartRange({ ...month, start: '2026-03-01' }, 2026).count).toBe(3);
    expect(chartRange(week, 2026)).toEqual({ start: '2026-01-05', count: 51 });
    // 2024: Senin pertama tanggal 1, 53 hari Senin
    expect(chartRange(week, 2024)).toEqual({ start: '2024-01-01', count: 53 });
    expect(chartRange(year, 2026)).toEqual({ start: '2021-01-01', count: 6 });
  });

  it('query URL', () => {
    expect(parseSlot({ period: 'weekly', start: '2026-12-24' })).toEqual(week);
    expect(parseSlot({ period: 'daily', start: '2026-12-24' })).toBeNull();
    expect(parseSlot({ period: 'weekly', start: '2026-02-31' })).toBeNull();
    expect(parseSlot({})).toBeNull();
  });
});
