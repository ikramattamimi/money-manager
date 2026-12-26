/** Perkiraan lebar satu angka Gabarito tebal, dalam em */
const DIGIT = 0.5;

/** Ukuran huruf terbesar (px, kelipatan 0,5) yang membuat `text` muat di `room` px */
export function fitText(text: string, room: number, max: number, min: number): number {
  if (!text) return max;
  const px = Math.floor((room / (text.length * DIGIT)) * 2) / 2;
  return Math.min(max, Math.max(min, px));
}
