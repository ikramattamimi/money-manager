import { MONTHS_SHORT } from '@/lib/time';

/** Teks tanggal di layar hasil baca. Masukan "YYYY-MM-DD" (tanggal WIB). */
const parts = (ymd: string) => ymd.split('-').map(Number) as [number, number, number];
const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

/** "Sab 26 Des" */
export function dayLabel(ymd: string): string {
  const [y, m, d] = parts(ymd);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS_SHORT[m - 1]}`;
}

/** Rentang ringkas: "26 Des 2026", "1–26 Des 2026", "28 Nov – 3 Des 2026" */
export function periodLabel(from: string, to: string): string {
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  const end = `${d2} ${MONTHS_SHORT[m2 - 1]} ${y2}`;
  if (from === to) return end;
  if (y1 !== y2) return `${d1} ${MONTHS_SHORT[m1 - 1]} ${y1} – ${end}`;
  return m1 === m2 ? `${d1}–${end}` : `${d1} ${MONTHS_SHORT[m1 - 1]} – ${end}`;
}
