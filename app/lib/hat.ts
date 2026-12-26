/*
 * Geometri koin bertopi (tanda app) untuk kepala layar. Pinggiran topi adalah
 * garis miring selebar layar; koin mengintip dari bawahnya sebesar `visible`.
 * Paling banyak sebanyak di ikon app: atas koin selalu tertutup topi, tidak
 * pernah keluar penuh.
 * Fungsi murni supaya bisa diuji tanpa Vue.
 */

/** Bentuk mahkota topi, persis ikon app (design/logo/simbol.svg) */
export const HAT_CROWN =
  'M75.41 94.63L78.85 55.43A19 19 0 0 1 102.18 39.13Q113.07 43.31 121.87 35.66A19 19 0 0 1 149.36 43L166.01 78.65Z';

/** Diameter koin dan kemiringan topi di ikon app */
const ICON_COIN = 148;
const ICON_TILT = 10;
/** Bagian koin yang terlihat di ikon app = batas saat `visible` 1 */
export const ICON_VISIBLE = 0.674;
/** Jarak mata dari dasar koin (bagian dari diameter): di ikon app, dan batas terendahnya */
const EYE_ICON = 0.485;
const EYE_LOW = 0.23;
/** Di HP pinggiran miring 4 derajat; di layar lebar turunnya tetap sekitar 25px */
const MAX_TILT = 4;
const MAX_DROP = 25;

export interface HatInput {
  /** Lebar area gambar */
  width: number;
  /** Jarak tengah topi dari tepi kanan */
  right: number;
  /** Tinggi pinggiran topi tepat di tengah topi */
  y: number;
  /** Diameter koin */
  size: number;
  /** Tebal pinggiran topi */
  brim: number;
  /** 0 = koin tersembunyi, 1 = terlihat sebanyak di ikon app */
  visible: number;
}

const f = (n: number) => Math.round(n * 100) / 100;

export function hatShape({ width, right, y, size, brim, visible }: HatInput) {
  const cx = width - right;
  const tilt = Math.min(MAX_TILT, (Math.atan(MAX_DROP / Math.max(cx, 1)) * 180) / Math.PI);
  const rad = (tilt * Math.PI) / 180;
  const v = Math.min(1, Math.max(0, visible)) * ICON_VISIBLE;
  /** Tinggi pinggiran di titik x */
  const lineY = (x: number) => f(y - (x - cx) * Math.tan(rad));
  // Koin digambar bersembunyi penuh, lalu digeser tegak lurus pinggiran
  const start = brim / 2 - size / 2;
  const coin = {
    x: f(cx + Math.sin(rad) * start),
    y: f(y + Math.cos(rad) * start),
    r: f(size / 2),
  };
  // Mata mengintip tepat di bawah pinggiran seperti di ikon app; saat koin hampir
  // tersembunyi mata berhenti di dekat dasar koin lalu ikut tertutup
  const lift = Math.max(0, v - (ICON_VISIBLE - EYE_ICON) - EYE_LOW);
  const along = (d: number) => ({ x: f(Math.sin(rad) * size * d), y: f(Math.cos(rad) * size * d) });
  return {
    tilt,
    lineY,
    coin,
    eye: {
      x: f(coin.x + size * 0.16),
      y: f(coin.y + size * (0.5 - EYE_LOW)),
      r: f(size * 0.115),
    },
    shift: along(v),
    eyeShift: along(v - lift),
    crown: `translate(${f(cx)} ${f(y)}) rotate(${f(ICON_TILT - tilt)}) scale(${f((size / ICON_COIN) * 1000) / 1000}) translate(-122.5 -107.3)`,
  };
}
