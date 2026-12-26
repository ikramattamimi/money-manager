import { describe, expect, it } from 'vitest';
import { loginStage } from './loginStage';

describe('loginStage', () => {
  it('ukuran acuan sama dengan rancangan', () => {
    expect(loginStage('phone', 390, 844)).toMatchObject({
      hat: { y: 188, size: 196, brim: 19, right: 195 },
      titleTop: 404,
    });
    expect(loginStage('portrait', 820, 1180)).toMatchObject({
      hat: { y: 268, size: 290, brim: 26, right: 410 },
      titleTop: 596,
    });
    expect(loginStage('landscape', 1280, 800)).toMatchObject({
      hat: { y: 226, size: 228, brim: 22, right: 1020 },
      titleTop: 490,
      left: 112,
      side: 100,
      formTop: 330,
    });
  });

  it('layar pendek mengecilkan topi, isian tetap muat', () => {
    const s = loginStage('phone', 360, 740);
    expect(s.hat.size).toBeLessThan(196);
    expect(s.titleTop + 378).toBeLessThanOrEqual(740);
    expect(loginStage('phone', 320, 480).hat.size).toBe(88);
  });

  it('layar tinggi menurunkan semuanya tanpa membesarkan topi', () => {
    const s = loginStage('landscape', 1920, 1080);
    expect(s.hat).toMatchObject({ y: 366, size: 228 });
    expect(s.titleTop).toBe(630);
    expect(s.left).toBe(160);
  });
});
