import { describe, expect, it } from 'vitest';
import { findEmoji, splitEmoji, startsWithEmoji } from '#shared/emoji';
import { CATEGORY_ICONS } from './icons';
import { categoryMark, displayName, ownGlyph } from './mark';
import { EMOJI_CHOICES, ICON_CHOICES, searchChoices } from './markChoices';

const cat = (name: string, extra: { emoji?: string; icon?: string; tone?: string } = {}) => ({
  name,
  emoji: '',
  icon: 'tag',
  tone: 'r1',
  ...extra,
});

describe('categoryMark', () => {
  it('kolom emoji menang atas emoji di nama dan ikon', () => {
    const c = cat('🍜 Makan', { emoji: '🥘', icon: 'utensils' });
    expect(categoryMark(c)).toEqual({ emoji: '🥘', icon: '', tone: 'r1' });
  });

  it('emoji di depan nama menang atas ikon', () => {
    expect(ownGlyph(cat('🍜 Makan', { icon: 'utensils' }))).toEqual({ emoji: '🍜', icon: '' });
  });

  it('ikon dipakai kalau dikenal; tag dan nama asing = belum dipilih', () => {
    expect(ownGlyph(cat('Makan', { icon: 'utensils' }))).toEqual({ emoji: '', icon: 'utensils' });
    expect(ownGlyph(cat('Makan'))).toBeNull();
    expect(ownGlyph(cat('Makan', { icon: 'ikon-lama' }))).toBeNull();
  });

  it('sub tanpa tanda memakai tanda induknya, warnanya selalu warna induk', () => {
    const parent = cat('Makan', { emoji: '🥘', tone: 'r2' });
    expect(categoryMark(cat('Kopi'), parent)).toEqual({ emoji: '🥘', icon: '', tone: 'r2' });
    expect(categoryMark(cat('Kopi', { icon: 'coffee' }), parent)).toEqual({
      emoji: '',
      icon: 'coffee',
      tone: 'r2',
    });
  });

  it('tanpa apa-apa = koin warna polos; kategori terhapus = abu-abu', () => {
    expect(categoryMark(cat('Makan'))).toEqual({ emoji: '', icon: '', tone: 'r1' });
    expect(categoryMark(undefined)).toEqual({ emoji: '', icon: '', tone: 'neutral' });
  });

  it('beberapa emoji hasil impor: hanya yang pertama', () => {
    expect(ownGlyph(cat('Makan', { emoji: '🍔🍟' }))?.emoji).toBe('🍔');
  });
});

describe('emoji di depan nama', () => {
  it.each([
    ['🅿️ Parkir', '🅿️', 'Parkir'],
    ['👨‍👩‍👧 Keluarga', '👨‍👩‍👧', 'Keluarga'],
    ['🇮🇩 Lokal', '🇮🇩', 'Lokal'],
    ['🏃🏽‍♂️Lari', '🏃🏽‍♂️', 'Lari'],
    ['1️⃣ Utama', '1️⃣', 'Utama'],
    ['❤ Pacar', '❤', 'Pacar'],
  ])('%s', (raw, emoji, name) => {
    expect(splitEmoji(raw)).toEqual({ emoji, name });
    expect(displayName(raw)).toBe(name);
    expect(findEmoji(raw)).toEqual([emoji]);
  });

  it('angka dan tulisan biasa bukan emoji', () => {
    for (const name of ['3D Print', '1 Juta', '#Penting', '* Lain', 'Makan 🍔']) {
      expect(splitEmoji(name)).toEqual({ emoji: '', name });
      expect(startsWithEmoji(name)).toBe(false);
    }
    expect(findEmoji('12 makan #1')).toEqual([]);
  });

  it('nama yang hanya berisi emoji tidak dikosongkan', () => {
    expect(displayName('🍔')).toBe('🍔');
  });
});

describe('pilihan ikon dan emoji', () => {
  const icons = (query: string) => searchChoices(ICON_CHOICES, query).map((c) => c.key);
  const emojis = (query: string) => searchChoices(EMOJI_CHOICES, query).map((c) => c.key);

  it('semua ikon punya label dan kata kunci, tanpa tag', () => {
    expect(ICON_CHOICES).toHaveLength(Object.keys(CATEGORY_ICONS).length - 1);
    expect(ICON_CHOICES.filter((c) => c.label === c.key)).toEqual([]);
    expect(icons('tag')).not.toContain('tag');
  });

  it('semua emoji satu emoji utuh dan tidak berulang', () => {
    for (const { key } of EMOJI_CHOICES) expect(findEmoji(key)).toEqual([key]);
    expect(new Set(EMOJI_CHOICES.map((c) => c.key)).size).toBe(EMOJI_CHOICES.length);
  });

  it('mencari dengan kata Indonesia dan Inggris, yang paling cocok dulu', () => {
    expect(icons('makan')[0]).toBe('utensils');
    expect(icons('Bensin')[0]).toBe('fuel');
    expect(icons('listrik')[0]).toBe('zap');
    expect(icons('kucing')[0]).toBe('cat');
    expect(icons('food')).toContain('utensils');
    expect(emojis('kucing')[0]).toBe('🐱');
    expect(emojis('bensin')[0]).toBe('⛽');
  });

  it('semua kata harus cocok; kosong = semua; tidak ada = daftar kosong', () => {
    expect(icons('potong rambut')).toEqual(['scissors']);
    expect(icons('  ')).toHaveLength(ICON_CHOICES.length);
    expect(icons('qwerty')).toEqual([]);
  });
});
