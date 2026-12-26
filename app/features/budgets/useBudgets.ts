import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import type { Tone } from '@/components/data/tone';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { useCategories } from '@/features/categories/useCategories';
import { todayWib } from '@/features/stats/period';
import { transactionKeys } from '@/features/transactions/keys';
import { budgetsApi, type BudgetStatus } from './api';
import { chartRange, slotOn, type BudgetPeriod, type BudgetSlot } from './period';

// Di bawah kunci transaksi: pemakaian budget ikut diperbarui setiap transaksi berubah
export const budgetKeys = {
  all: [...transactionKeys.all, 'budgets'] as const,
  status: (bookId: string | null, slot: BudgetSlot) =>
    [...budgetKeys.all, bookId, slot.period, slot.start] as const,
  trend: (bookId: string | null, p: BudgetPeriod, start: string, n: number, c: string | null) =>
    [...budgetKeys.all, 'trend', bookId, p, start, n, c] as const,
};

export interface BudgetView extends BudgetStatus {
  label: string;
  /** Budget periode ini + sisa periode lalu (kalau dibawa) */
  limit: number;
  remaining: number;
  ratio: number;
  /** Aman, hampir habis (≥ 80%), atau lewat */
  tone: Extract<Tone, 'ok' | 'warn' | 'bad'>;
}

export function budgetTone(ratio: number): BudgetView['tone'] {
  return ratio > 1 ? 'bad' : ratio >= 0.8 ? 'warn' : 'ok';
}

/** Data lama selama memuat, tapi tidak pernah dari buku atau jenis budget lain */
function keepWithinPeriod(bookId: Ref<string | null>, period: () => BudgetPeriod) {
  const keep = keepWithinBook(bookId);
  return <T>(previous: T | undefined, query?: { queryKey: readonly unknown[] }) =>
    query?.queryKey.includes(period()) ? keep(previous, query) : undefined;
}

export function useBudgetStatus(slot: Ref<BudgetSlot>) {
  const { bookId } = useActiveBook();
  const categories = useCategories();
  const query = useQuery({
    queryKey: computed(() => budgetKeys.status(bookId.value, slot.value)),
    queryFn: () => budgetsApi.status(bookId.value!, slot.value),
    enabled: computed(() => !!bookId.value),
    placeholderData: keepWithinPeriod(bookId, () => slot.value.period),
  });

  const views = computed<BudgetView[]>(() =>
    (query.data.value ?? [])
      .map((b) => {
        const limit = b.amount + b.carried;
        const ratio = limit ? b.spent / limit : 0;
        return {
          ...b,
          label: b.category_id ? categories.label(b.category_id, true) : 'Semua pengeluaran',
          limit,
          remaining: limit - b.spent,
          ratio,
          tone: budgetTone(ratio),
        };
      })
      // Budget total dulu, lalu yang paling mendekati habis
      .sort((a, b) => Number(!!a.category_id) - Number(!!b.category_id) || b.ratio - a.ratio),
  );
  return { query, views };
}

/** Budget dan pengeluaran per periode untuk grafik rincian, di tahun `viewYear` */
export function useBudgetTrend(
  period: Ref<BudgetPeriod>,
  viewYear: Ref<number>,
  categoryId: Ref<string | null>,
  enabled: Ref<boolean>,
) {
  const { bookId, monthStartDay } = useActiveBook();
  const range = computed(() =>
    chartRange(slotOn(period.value, todayWib(), monthStartDay.value), viewYear.value),
  );
  return useQuery({
    queryKey: computed(() =>
      budgetKeys.trend(
        bookId.value,
        period.value,
        range.value.start,
        range.value.count,
        categoryId.value,
      ),
    ),
    queryFn: () =>
      budgetsApi.trend(
        bookId.value!,
        period.value,
        range.value.start,
        range.value.count,
        categoryId.value,
      ),
    enabled: computed(() => !!bookId.value && enabled.value),
    placeholderData: keepWithinPeriod(bookId, () => period.value),
  });
}

export function useBudgetMutations() {
  const client = useQueryClient();
  const toast = useToast();
  const { bookId } = useActiveBook();
  const invalidate = () => client.invalidateQueries({ queryKey: budgetKeys.all });
  const onError = (error: Error) => toast.show(error.message);

  return {
    set: useMutation({
      mutationFn: (input: {
        categoryId: string | null;
        amount: number;
        carryOver: boolean;
        slot: BudgetSlot;
      }) => budgetsApi.set({ ...input, bookId: bookId.value! }),
      onSuccess: invalidate,
      onError,
    }),
    remove: useMutation({
      mutationFn: (input: { period: BudgetPeriod; categoryId: string | null }) =>
        budgetsApi.remove(bookId.value!, input.period, input.categoryId),
      onSuccess: invalidate,
      onError,
    }),
  };
}
