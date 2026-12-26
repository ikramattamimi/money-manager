import type { H3Event } from 'h3';
import type { ParsedImport } from '#shared/types/import';
import { categoryNotices, matchCategories, type BookCategory } from './categoryMatch';
import { dbError, supabaseForUser } from './supabase';

const lower = (s: string) => s.trim().toLowerCase();

/** Kategori buku, urut aktif dulu lalu tertua (sama dengan RPC commit_import) */
export async function bookCategories(
  db: ReturnType<typeof supabaseForUser>,
  bookId: string,
): Promise<BookCategory[]> {
  const { data, error } = await db
    .from('categories')
    .select('id, name, kind, parent_id, archived')
    .eq('book_id', bookId)
    .order('archived')
    .order('created_at');
  if (error) throw dbError(error);
  return data;
}

/**
 * Cocokkan hasil parsing dengan isi buku: akun dan kategori dengan nama yang
 * sama (tidak peka huruf besar/kecil; emoji di depan nama kategori diabaikan),
 * dan transaksi yang sudah pernah diimpor.
 */
export async function matchWithBook(event: H3Event, bookId: string, parsed: ParsedImport) {
  const db = supabaseForUser(event);

  const [accounts, categories] = await Promise.all([
    db.from('accounts').select('id, name').eq('book_id', bookId),
    bookCategories(db, bookId),
  ]);
  if (accounts.error) throw dbError(accounts.error);

  const accountIds = new Map<string, string>();
  for (const a of accounts.data ?? [])
    if (!accountIds.has(lower(a.name))) accountIds.set(lower(a.name), a.id);

  const matches = matchCategories(parsed.categories, categories);
  const newCategories = parsed.categories.filter((c) => !matches.has(c.key));

  // Duplikat: kunci yang sudah ada di buku, dicek per 1.000 kunci
  const keys = parsed.transactions.map((t) => t.dedupeKey);
  const duplicates = new Set<string>();
  for (let i = 0; i < keys.length; i += 1000) {
    const { data, error: keyError } = await db.rpc('import_existing_keys', {
      p_book_id: bookId,
      p_keys: keys.slice(i, i + 1000),
    });
    if (keyError) throw dbError(keyError);
    for (const key of data ?? []) duplicates.add(key);
  }

  return {
    db,
    accountIds,
    newCategories,
    matchedCategories: parsed.categories.length - newCategories.length,
    categoryNotices: categoryNotices(parsed.categories, matches),
    duplicates,
  };
}
