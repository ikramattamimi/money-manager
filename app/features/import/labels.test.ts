import { describe, expect, it } from 'vitest';
import { dayLabel, periodLabel } from './labels';

describe('dayLabel', () => {
  it('hari, tanggal, bulan singkat', () => {
    expect(dayLabel('2026-12-26')).toBe('Sab 26 Des');
    expect(dayLabel('2026-03-01')).toBe('Min 1 Mar');
  });
});

describe('periodLabel', () => {
  it('meringkas bagian yang sama', () => {
    expect(periodLabel('2026-12-26', '2026-12-26')).toBe('26 Des 2026');
    expect(periodLabel('2026-12-01', '2026-12-26')).toBe('1–26 Des 2026');
    expect(periodLabel('2026-11-28', '2026-12-03')).toBe('28 Nov – 3 Des 2026');
    expect(periodLabel('2025-12-28', '2026-01-03')).toBe('28 Des 2025 – 3 Jan 2026');
  });
});
