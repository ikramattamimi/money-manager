import { describe, expect, it } from 'vitest';
import { formatMove, splitColumns } from './view';

describe('formatMove', () => {
  it('bertanda tanpa Rp', () => {
    expect(formatMove(300_000)).toBe('+300.000');
    expect(formatMove(-24_000)).toBe('−24.000');
    expect(formatMove(0)).toBe('0');
  });
});

describe('splitColumns', () => {
  const cols = (heights: number[]) => splitColumns(heights, (h) => h);

  it('memotong di tempat yang paling seimbang tanpa mengubah urutan', () => {
    expect(cols([98, 152, 152, 98])).toEqual([
      [98, 152],
      [152, 98],
    ]);
    expect(cols([400, 100, 100, 100])).toEqual([[400], [100, 100, 100]]);
  });

  it('kosong dan satu isi tetap di kolom kiri', () => {
    expect(cols([])).toEqual([[], []]);
    expect(cols([50])).toEqual([[50], []]);
  });
});
