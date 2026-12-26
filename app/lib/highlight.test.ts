import { describe, expect, it } from 'vitest';
import { splitMatch } from './highlight';

describe('splitMatch', () => {
  it('menandai semua kemunculan tanpa mengubah hurufnya', () => {
    expect(splitMatch('Kopi susu, kopi hitam', 'kopi')).toEqual([
      { text: 'Kopi', hit: true },
      { text: ' susu, ', hit: false },
      { text: 'kopi', hit: true },
      { text: ' hitam', hit: false },
    ]);
  });

  it('tanpa kata kunci atau tidak cocok: teks utuh', () => {
    expect(splitMatch('Bensin', ' ')).toEqual([{ text: 'Bensin', hit: false }]);
    expect(splitMatch('Bensin', 'kopi')).toEqual([{ text: 'Bensin', hit: false }]);
    expect(splitMatch('', 'kopi')).toEqual([]);
  });

  it('karakter khusus dianggap teks biasa', () => {
    expect(splitMatch('Diskon 50% (promo)', '% (')).toEqual([
      { text: 'Diskon 50', hit: false },
      { text: '% (', hit: true },
      { text: 'promo)', hit: false },
    ]);
  });
});
