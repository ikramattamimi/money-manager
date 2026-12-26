// Pengenal emoji, dipakai app (tanda kategori) dan server (impor Realbyte).
// Ditulis sebagai pola, bukan \p{RGI_Emoji} atau Intl.Segmenter, supaya tetap
// jalan di iPhone lama. Angka biasa ("3D Print") bukan emoji; 1️⃣ emoji.
const PICTURE = String.raw`\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})*[\u{E0020}-\u{E007F}]*`;
const EMOJI = String.raw`(?:\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|${PICTURE}(?:\u200D${PICTURE})*)`;

const ANY = new RegExp(EMOJI, 'gu');
const LEADING = new RegExp(String.raw`^((?:${EMOJI}(?:\u200D|\uFE0F)*)+)\s*`, 'u');

/** "🥘 Food" → { emoji: "🥘", name: "Food" }; nama yang hanya berisi emoji dibiarkan utuh */
export function splitEmoji(raw: string): { emoji: string; name: string } {
  const value = raw.trim();
  const match = value.match(LEADING);
  const name = match ? value.slice(match[0].length).trim() : '';
  return match && name ? { emoji: match[1]!, name } : { emoji: '', name: value };
}

export const startsWithEmoji = (text: string): boolean => LEADING.test(text.trim());

/** Emoji utuh (termasuk gabungan seperti 👨‍👩‍👧) di dalam teks, urut dari depan */
export const findEmoji = (text: string): string[] => text.match(ANY) ?? [];
