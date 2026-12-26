import { describe, expect, it } from 'vitest';
import { fitText } from './fitText';

describe('fitText', () => {
  it('memakai ukuran terbesar kalau muat', () => {
    expect(fitText('2.899.500', 230, 47, 28)).toBe(47);
    expect(fitText('', 230, 47, 28)).toBe(47);
  });
  it('turun mengikuti panjang angka, tidak di bawah batas terkecil', () => {
    expect(fitText('12.899.500', 200, 47, 28)).toBe(40);
    expect(fitText('1.112.899.500', 100, 47, 28)).toBe(28);
  });
});
