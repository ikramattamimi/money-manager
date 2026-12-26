import { describe, expect, it } from 'vitest';
import { loginStage } from './loginStage';

describe('loginStage', () => {
  it('ukuran acuan sama dengan rancangan', () => {
    expect(loginStage('phone', 390, 780)).toMatchObject({
      hat: { y: 188, size: 196, brim: 19, right: 195 },
      titleTop: 344,
    });
    expect(loginStage('portrait', 820, 1086)).toMatchObject({
      hat: { y: 268, size: 290, brim: 26, right: 410 },
      titleTop: 504,
    });
    expect(loginStage('landscape', 1280, 728)).toMatchObject({
      hat: { y: 226, size: 228, brim: 22, right: 1020 },
      titleTop: 418,
      left: 112,
      side: 100,
      formTop: 270,
    });
  });

  it('layar pendek mengecilkan topi, isian tetap muat', () => {
    const s = loginStage('phone', 360, 640);
    expect(s.hat.size).toBeLessThan(196);
    expect(s.titleTop + 378).toBeLessThanOrEqual(640);
    expect(loginStage('phone', 320, 480).hat.size).toBe(88);
  });

  it('layar tinggi menurunkan semuanya tanpa membesarkan topi', () => {
    const s = loginStage('landscape', 1920, 1080);
    expect(s.hat).toMatchObject({ y: 402, size: 228 });
    expect(s.titleTop).toBe(594);
    expect(s.left).toBe(160);
  });
});
