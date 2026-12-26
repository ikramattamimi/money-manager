import { findEmoji, splitEmoji } from '#shared/emoji';
import type { Tone } from '@/components/data/tone';
import type { Category } from './api';
import { asTone, CATEGORY_ICONS } from './icons';

/** Isi kolom `categories.icon` yang berarti belum dipilih */
export const NO_ICON = 'tag';

/** Emoji atau kunci CATEGORY_ICONS; dua-duanya kosong = koin warna polos */
export interface Glyph {
  emoji: string;
  icon: string;
}
export const NO_GLYPH: Glyph = { emoji: '', icon: '' };

/** Tanda siap gambar untuk CatMark */
export interface CategoryMark extends Glyph {
  tone: Tone;
}

type Marked = Pick<Category, 'name' | 'emoji' | 'icon'>;

/** Nama tanpa emoji di depannya: emojinya sudah tampil sebagai tanda */
export const displayName = (name: string): string => splitEmoji(name).name;

/** Tanda milik kategori sendiri: kolom emoji, emoji di depan nama, lalu ikon; null = belum ada */
export function ownGlyph(c: Marked): Glyph | null {
  const emoji = findEmoji(c.emoji)[0] ?? findEmoji(splitEmoji(c.name).emoji)[0];
  if (emoji) return { emoji, icon: '' };
  return c.icon !== NO_ICON && CATEGORY_ICONS[c.icon] ? { emoji: '', icon: c.icon } : null;
}

/** Tanda kategori di layar: miliknya, atau milik induknya. Warnanya selalu warna induk */
export function categoryMark(
  c: (Marked & Pick<Category, 'tone'>) | undefined,
  parent?: Marked & Pick<Category, 'tone'>,
): CategoryMark {
  const glyph = (c && ownGlyph(c)) ?? (parent && ownGlyph(parent)) ?? NO_GLYPH;
  return { ...glyph, tone: asTone((parent ?? c)?.tone) };
}
