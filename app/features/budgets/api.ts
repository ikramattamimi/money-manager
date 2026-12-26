import type { Database } from '@/lib/database.types';
import { useSupabase } from '@/lib/supabase';
import type { BudgetPeriod, BudgetSlot } from './period';

type Fn = Database['public']['Functions'];
export type BudgetStatus = Fn['budget_period_status']['Returns'][number];
export type BudgetTrendRow = Fn['budget_trend']['Returns'][number];

export const budgetsApi = {
  /** Budget sejenis yang berlaku di periode itu beserta pemakaiannya */
  async status(bookId: string, slot: BudgetSlot): Promise<BudgetStatus[]> {
    const { data, error } = await useSupabase().rpc('budget_period_status', {
      p_book_id: bookId,
      p_period: slot.period,
      p_start: slot.start,
    });
    if (error) throw new Error('Gagal memuat budget.', { cause: error });
    return data;
  },

  /** Nominal yang berlaku dan pengeluaran di `count` periode berurutan sejak `start` */
  async trend(
    bookId: string,
    period: BudgetPeriod,
    start: string,
    count: number,
    categoryId: string | null,
  ): Promise<BudgetTrendRow[]> {
    const { data, error } = await useSupabase().rpc('budget_trend', {
      p_book_id: bookId,
      p_period: period,
      p_start: start,
      p_count: count,
      p_category_id: categoryId ?? undefined,
    });
    if (error) throw new Error('Gagal memuat grafik budget.', { cause: error });
    return data;
  },

  /**
   * Atur budget mulai periode `slot`. Nominal baru berlaku dari periode itu dan
   * seterusnya, jadi perubahan yang dijadwalkan setelahnya (start_on lebih baru)
   * dilepas supaya nominal ini yang dipakai. `categoryId` null = budget total.
   * Periode sebelumnya tetap memakai nominal lama; budget jenis lain tidak berubah.
   */
  async set(input: {
    bookId: string;
    categoryId: string | null;
    amount: number;
    carryOver: boolean;
    slot: BudgetSlot;
  }): Promise<void> {
    const supabase = useSupabase();
    const { error } = await supabase.from('budgets').upsert(
      {
        book_id: input.bookId,
        category_id: input.categoryId,
        amount: input.amount,
        carry_over: input.carryOver,
        start_on: input.slot.start,
        period: input.slot.period,
      },
      { onConflict: 'book_id,category_id,period,start_on' },
    );
    if (error) throw new Error('Gagal menyimpan budget.', { cause: error });

    // Buang perubahan yang mulai setelahnya
    let newer = supabase
      .from('budgets')
      .delete()
      .eq('book_id', input.bookId)
      .eq('period', input.slot.period)
      .gt('start_on', input.slot.start);
    newer = input.categoryId
      ? newer.eq('category_id', input.categoryId)
      : newer.is('category_id', null);
    const { error: trimError } = await newer;
    if (trimError) throw new Error('Gagal menyimpan budget.', { cause: trimError });
  },

  /** Hapus budget kategori ini untuk semua periode sejenis (mis. semua minggu) */
  async remove(bookId: string, period: BudgetPeriod, categoryId: string | null): Promise<void> {
    let query = useSupabase().from('budgets').delete().eq('book_id', bookId).eq('period', period);
    query = categoryId ? query.eq('category_id', categoryId) : query.is('category_id', null);
    const { error } = await query;
    if (error) throw new Error('Gagal menghapus budget.', { cause: error });
  },
};
