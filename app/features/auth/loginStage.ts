/*
 * Ukuran topi besar di layar Masuk. Tiga susunan: HP dan tablet tegak (topi di
 * tengah, isian di bawahnya) dan mendatar (topi dan judul di kiri, isian di
 * kanan). Di layar pendek topinya mengecil supaya isian tetap terlihat; di
 * layar tinggi seluruhnya diturunkan ke tengah. Fungsi murni supaya bisa diuji.
 */

export type LoginLayout = 'phone' | 'portrait' | 'landscape';

/** Ukuran acuan tiap susunan pada tinggi layar rancangannya */
const BASE = {
  phone: { height: 844, y: 188, size: 196, brim: 19, title: 404, rest: 378 },
  portrait: { height: 1180, y: 268, size: 290, brim: 26, title: 596, rest: 460 },
  landscape: { height: 800, y: 226, size: 228, brim: 22, title: 490, rest: 310 },
} as const;
const MIN_SCALE = 0.45;

const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

export function loginStage(layout: LoginLayout, width: number, height: number) {
  const base = BASE[layout];
  // `rest` = tinggi yang dipakai judul dan isian di bawah topi
  const scale = clamp(MIN_SCALE, (height - base.rest) / base.title, 1);
  const offset = Math.max(0, Math.round((height - base.height) / 2));
  const landscape = layout === 'landscape';
  const left = landscape ? Math.round(clamp(40, width * 0.25 - 208, 160)) : 0;
  const cx = landscape ? left + 148 : width / 2;
  return {
    hat: {
      y: Math.round(base.y * scale) + offset,
      size: Math.round(base.size * scale),
      brim: Math.round(base.brim * scale),
      right: width - cx,
    },
    /** Jarak judul dari tepi atas */
    titleTop: Math.round(base.title * scale) + offset,
    /** Mendatar: jarak tepi kolom kiri dan kanan */
    left,
    side: landscape ? Math.round(clamp(40, width * 0.2 - 156, 140)) : 0,
    /** Mendatar: jarak isian dari tepi atas */
    formTop: landscape ? Math.round(330 * scale) + offset : 0,
  };
}
