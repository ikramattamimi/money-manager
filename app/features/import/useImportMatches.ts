import { useQuery } from '@tanstack/vue-query';
import { useSupabase } from '@/lib/supabase';
import type { Tables } from '@/lib/database.types';
import { importKeys } from './keys';

/** Catatan di buku yang mungkin sama dengan baris hasil baca */
export type ImportMatch = Pick<
  Tables<'transactions'>,
  'id' | 'note' | 'type' | 'amount' | 'occurred_at' | 'category_id'
>;

async function fetchMatches(ids: string[]): Promise<ImportMatch[]> {
  const out: ImportMatch[] = [];
  // Dibagi per 100 supaya alamat permintaannya tidak kepanjangan
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await useSupabase()
      .from('transactions')
      .select('id, note, type, amount, occurred_at, category_id')
      .in('id', ids.slice(i, i + 100));
    if (error) throw new Error('Gagal memuat catatan yang mirip.', { cause: error });
    out.push(...data);
  }
  return out;
}

/** Rincian catatan untuk baris Ragu, supaya bisa dibandingkan sebelum disimpan */
export function useImportMatches(ids: Ref<string[]>) {
  const query = useQuery({
    queryKey: computed(() => [...importKeys.all, 'matches', ids.value] as const),
    queryFn: () => fetchMatches(ids.value),
    enabled: computed(() => ids.value.length > 0),
  });
  return computed(() => new Map((query.data.value ?? []).map((t) => [t.id, t])));
}
