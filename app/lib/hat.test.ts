import { describe, expect, it } from 'vitest';
import { hatShape, ICON_VISIBLE } from './hat';

const phone = { width: 390, right: 58, y: 62, size: 84, brim: 11 };

describe('hatShape', () => {
  it('pinggiran turun ke kiri paling banyak 25px di semua lebar layar', () => {
    for (const width of [320, 390, 744, 1048, 1600]) {
      const s = hatShape({ ...phone, width, visible: 1 });
      expect(s.lineY(0) - phone.y).toBeGreaterThan(0);
      expect(s.lineY(0) - phone.y).toBeLessThanOrEqual(25.1);
      expect(s.tilt).toBeLessThanOrEqual(4);
    }
  });

  it('koin tersembunyi penuh saat 0 dan sebanyak di ikon app saat 1', () => {
    const none = hatShape({ ...phone, visible: 0 });
    expect(none.shift).toEqual({ x: 0, y: 0 });
    // Tepi bawah koin tepat di tepi bawah pinggiran
    expect(none.coin.y + none.coin.r).toBeCloseTo(phone.y + phone.brim / 2, 0);
    const full = hatShape({ ...phone, visible: 1 });
    expect(Math.hypot(full.shift.x, full.shift.y)).toBeCloseTo(phone.size * ICON_VISIBLE, 1);
    // Atas koin tetap di balik topi
    expect(full.coin.y - full.coin.r + full.shift.y).toBeLessThan(phone.y - phone.brim / 2);
  });

  it('mata tidak terpotong pinggiran selama koin terlihat sepertiga lebih', () => {
    for (const visible of [0.52, 0.7, 0.85, 1]) {
      const s = hatShape({ ...phone, visible });
      const top = s.eye.y + s.eyeShift.y - s.eye.r;
      expect(top).toBeGreaterThan(s.lineY(s.eye.x) + phone.brim / 2);
      // Tidak keluar dari koin
      const bottom = s.coin.y + s.shift.y + s.coin.r;
      expect(s.eye.y + s.eyeShift.y + s.eye.r).toBeLessThan(bottom);
    }
  });

  it('bagian terlihat dibatasi 0–1 (budget lewat atau bertambah)', () => {
    expect(hatShape({ ...phone, visible: -0.4 }).shift).toEqual({ x: 0, y: 0 });
    expect(hatShape({ ...phone, visible: 1.7 }).shift).toEqual(
      hatShape({ ...phone, visible: 1 }).shift,
    );
  });
});
