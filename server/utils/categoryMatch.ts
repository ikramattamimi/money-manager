import { splitEmoji } from '#shared/emoji';
import type { ImportCategory, ImportCategoryNotice } from '#shared/types/import';

export interface BookCategory {
  id: string;
  name: string;
  kind: 'income' | 'expense';
  parent_id: string | null;
  archived: boolean;
}

/** "🥘 Food" dan "food " dianggap sama; emoji di depan nama tidak ikut dibandingkan */
const plain = (name: string) => splitEmoji(name).name.toLowerCase();

export interface CategoryMatch {
  category: BookCategory;
  /** Kategori lain yang juga cocok, tidak dipakai */
  twins: BookCategory[];
}

/**
 * Pasangkan kategori file impor dengan kategori buku: kunci impor → kategori buku.
 * Sub hanya dicari di bawah induk yang cocok. `existing` harus urut aktif dulu
 * lalu tertua, sama dengan urutan pilihan RPC commit_import.
 */
export function matchCategories(
  imported: ImportCategory[],
  existing: BookCategory[],
): Map<string, CategoryMatch> {
  const matches = new Map<string, CategoryMatch>();
  const match = (c: ImportCategory, parentId: string | null) => {
    // Kalau beberapa cocok ("Food" dan "🥘 Food"), yang aktif dan tertua menang
    const [category, ...twins] = existing.filter(
      (e) => e.kind === c.kind && e.parent_id === parentId && plain(e.name) === plain(c.name),
    );
    if (category) matches.set(c.key, { category, twins });
  };

  for (const c of imported) if (!c.parentKey) match(c, null);
  for (const c of imported) {
    const parent = c.parentKey ? matches.get(c.parentKey) : undefined;
    if (parent) match(c, parent.category.id);
  }
  return matches;
}

/** Hanya yang perlu dicek user: punya kembaran, atau yang terpilih diarsipkan */
export function categoryNotices(
  imported: ImportCategory[],
  matches: Map<string, CategoryMatch>,
): ImportCategoryNotice[] {
  const nameOf = new Map(imported.map((c) => [c.key, c.name]));
  const brief = (c: BookCategory) => ({ name: c.name, archived: c.archived });
  return imported.flatMap((c) => {
    const m = matches.get(c.key);
    if (!m || (!m.twins.length && !m.category.archived)) return [];
    return {
      key: c.key,
      name: c.name,
      parent: c.parentKey ? (nameOf.get(c.parentKey) ?? null) : null,
      used: brief(m.category),
      twins: m.twins.map(brief),
    };
  });
}
