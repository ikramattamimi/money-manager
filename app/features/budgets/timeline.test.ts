import { describe, expect, it } from 'vitest';
import { budgetSummary, reachedText, lineState, slotTimeline } from './timeline';

describe('slotTimeline', () => {
  it('bulan berjalan', () => {
    const t = slotTimeline({ period: 'monthly', start: '2026-12-01' }, 1, '2026-12-26');
    expect([t.days, t.today, t.running]).toEqual([31, 26, true]);
    expect([t.first, t.last, t.todayLabel]).toEqual(['1 Des', '31', 'Hari ini, 26']);
    expect(t.date(27)).toBe('27 Des');
  });

  it('awal bulan tanggal 25: penandanya tetap tanggal kalender', () => {
    const t = slotTimeline({ period: 'monthly', start: '2026-12-01' }, 25, '2026-12-03');
    expect([t.first, t.last]).toEqual([t.date(1), t.date(t.days)]);
    expect(t.mark(t.today)).toBe('3');
  });

  it('minggu dan tahun', () => {
    const w = slotTimeline({ period: 'weekly', start: '2026-12-21' }, 1, '2026-12-26');
    expect([w.days, w.today, w.first, w.last]).toEqual([7, 6, '21 Des', '27']);
    const y = slotTimeline({ period: 'yearly', start: '2026-01-01' }, 1, '2026-12-26');
    expect([y.days, y.first, y.last, y.mark(60)]).toEqual([365, 'Jan', 'Des', 'Mar']);
  });

  it('periode lalu dianggap selesai, periode depan belum mulai', () => {
    const past = slotTimeline({ period: 'monthly', start: '2026-11-01' }, 1, '2026-12-26');
    expect([past.today, past.running]).toEqual([30, false]);
    const next = slotTimeline({ period: 'monthly', start: '2027-01-01' }, 1, '2026-12-26');
    expect([next.today, next.running]).toEqual([0, false]);
  });
});

describe('lineState', () => {
  const t = slotTimeline({ period: 'monthly', start: '2026-12-01' }, 1, '2026-12-26');

  it('boros kalau uangnya melewati hari ini', () => {
    expect(lineState({ limit: 1_500_000, spent: 1_284_000 }, t)).toMatchObject({
      over: true,
      mark: '27',
    });
    expect(lineState({ limit: 6_000_000, spent: 4_186_000 }, t)).toMatchObject({
      over: false,
      mark: '22',
    });
  });

  it('lewat budget ditulis 31+ di ujung garis; belum terpakai tanpa penanda', () => {
    expect(lineState({ limit: 100_000, spent: 150_000 }, t)).toMatchObject({
      reached: 1,
      mark: '31+',
    });
    expect(lineState({ limit: 100_000, spent: 0 }, t).mark).toBe('');
  });
});

describe('budgetSummary', () => {
  const slot = { period: 'monthly', start: '2026-12-01' } as const;
  const name = { unit: 'bulan', label: 'Desember 2026' };
  const total = (limit: number, spent: number) => ({ limit, spent, remaining: limit - spent });

  it('periode berjalan: laju dan jatah per hari sampai akhir periode', () => {
    const t = slotTimeline(slot, 1, '2026-12-26');
    expect(budgetSummary(total(6_000_000, 4_186_000), t, name)).toEqual({
      caption: 'Sisa bulan ini',
      headline: 'Hemat 4 hari',
      detail: '362.800 per hari sampai 31 Des',
      bad: false,
    });
  });

  it('lewat budget dan hari terakhir', () => {
    const t = slotTimeline(slot, 1, '2026-12-26');
    const over = budgetSummary(total(1_000_000, 1_200_000), t, name);
    expect(over).toMatchObject({ caption: 'Lewat bulan ini', bad: true });
    expect(over.detail).toBe('Terpakai 1.200.000 dari 1.000.000');
    const last = slotTimeline(slot, 1, '2026-12-31');
    expect(budgetSummary(total(1_000_000, 500_000), last, name).detail).toBe(
      'Hari ini hari terakhir',
    );
  });

  it('periode lalu dan mendatang tidak punya laju', () => {
    const past = budgetSummary(
      total(1_000_000, 700_000),
      slotTimeline(slot, 1, '2027-01-05'),
      name,
    );
    expect(past).toMatchObject({
      caption: 'Sisa Desember 2026',
      headline: 'Budget 1.000.000',
      detail: 'Terpakai 700.000',
    });
    const next = budgetSummary(total(3_100_000, 0), slotTimeline(slot, 1, '2026-11-05'), name);
    expect(next.detail).toBe('100.000 per hari');
  });
});

describe('reachedText', () => {
  it('menyebut tanggal yang dicapai uangnya', () => {
    const t = slotTimeline({ period: 'monthly', start: '2026-12-01' }, 1, '2026-12-26');
    expect(reachedText({ limit: 310, spent: 270 }, t)).toBe('Jatah terpakai sampai 27 Des');
    expect(reachedText({ limit: 310, spent: 0 }, t)).toBe('Belum terpakai');
    expect(reachedText({ limit: 310, spent: 311 }, t)).toContain('lewat dari akhir periode');
  });
});
