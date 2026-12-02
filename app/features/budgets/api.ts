import type { Database } from '@/lib/database.types';
import { useSupabase } from '@/lib/supabase';

export type BudgetStatus = Database['public']['Functions']['budget_status']['Returns'][number];

export const budgetsApi = {
  /** Budget yang berlaku di bulan itu beserta pemakaiannya */
  async status(bookId: string, year: number, month: number): Promise<BudgetStatus[]> {
    const { data, error } = await useSupabase().rpc('budget_status', {
      p_book_id: bookId,
      p_year: year,
      p_month: month,
    });
    if (error) throw new Error('Gagal memuat budget.', { cause: error });
    return data;
  },

  /** Riwayat nominal satu budget (tiap perubahan berlaku mulai `start_on`), lama ke baru */
  async history(
    bookId: string,
    categoryId: string | null,
  ): Promise<{ amount: number; start_on: string }[]> {
    let query = useSupabase()
      .from('budgets')
      .select('amount, start_on')
      .eq('book_id', bookId)
      .eq('period', 'monthly');
    query = categoryId ? query.eq('category_id', categoryId) : query.is('category_id', null);
    const { data, error } = await query.order('start_on');
    if (error) throw new Error('Gagal memuat riwayat budget.', { cause: error });
    return data;
  },

  /**
   * Atur budget mulai bulan `startOn` (tanggal 1). Nominal baru berlaku dari
   * bulan itu dan seterusnya, jadi perubahan yang dijadwalkan setelahnya
   * (start_on lebih baru) dilepas supaya nominal ini yang dipakai. `categoryId`
   * null = budget total. Bulan sebelum `startOn` tetap memakai nominal lama.
   */
  async set(input: {
    bookId: string;
    categoryId: string | null;
    amount: number;
    carryOver: boolean;
    startOn: string;
  }): Promise<void> {
    const supabase = useSupabase();
    const { error } = await supabase.from('budgets').upsert(
      {
        book_id: input.bookId,
        category_id: input.categoryId,
        amount: input.amount,
        carry_over: input.carryOver,
        start_on: input.startOn,
        period: 'monthly',
      },
      { onConflict: 'book_id,category_id,period,start_on' },
    );
    if (error) throw new Error('Gagal menyimpan budget.', { cause: error });

    // Berlaku mulai `startOn`: buang perubahan yang mulai setelahnya
    let newer = supabase
      .from('budgets')
      .delete()
      .eq('book_id', input.bookId)
      .eq('period', 'monthly')
      .gt('start_on', input.startOn);
    newer = input.categoryId
      ? newer.eq('category_id', input.categoryId)
      : newer.is('category_id', null);
    const { error: trimError } = await newer;
    if (trimError) throw new Error('Gagal menyimpan budget.', { cause: trimError });
  },

  /** Hapus budget kategori ini untuk semua bulan */
  async remove(bookId: string, categoryId: string | null): Promise<void> {
    let query = useSupabase().from('budgets').delete().eq('book_id', bookId);
    query = categoryId ? query.eq('category_id', categoryId) : query.is('category_id', null);
    const { error } = await query;
    if (error) throw new Error('Gagal menghapus budget.', { cause: error });
  },
};
