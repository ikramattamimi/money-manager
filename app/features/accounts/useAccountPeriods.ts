import { useQuery } from '@tanstack/vue-query';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { useYearsOverview } from '@/features/transactions/useTransactions';
import { accountsApi, type Account } from './api';
import { accountKeys } from './keys';
import {
  fromBalancesAt,
  fromLedger,
  monthPlan,
  movedMonths,
  yearBalances,
  yearPlan,
  type MonthPlan,
} from './months';
import { useAccountYear } from './useAccountMonth';
import { useAccountLedger } from './useAccounts';

/** Sama dengan AccountDetail tanpa RPC, jadi satu permintaan riwayat untuk keduanya */
const LEDGER_LIMIT = 1000;

/**
 * Saldo semua akun per akhir tahun (RPC account_balances_at dengan batas awal
 * tiap tahun). Tahunnya dari years_overview: tahun yang ada transaksinya di
 * buku, sama dengan Transaksi › Bulanan.
 */
function useAccountYears() {
  const { bookId, monthStartDay } = useActiveBook();
  const overview = useYearsOverview(ref(true), ref(null));
  const plan = computed(() =>
    yearPlan(
      (overview.data.value ?? []).map((y) => y.year),
      monthStartDay.value,
    ),
  );
  const query = useQuery({
    queryKey: computed(() =>
      accountKeys.years(bookId.value, plan.value.years, monthStartDay.value),
    ),
    queryFn: async () => {
      const current = plan.value;
      const rows = await accountsApi.balancesAt(bookId.value!, current.cuts);
      return { plan: current, byAccount: rows ? fromBalancesAt(rows, current) : null };
    },
    // Satu tahun saja tidak ditampilkan
    enabled: computed(() => !!bookId.value && plan.value.years.length > 1),
    placeholderData: keepWithinBook(bookId),
  });
  return { query, plan };
}

/**
 * Isi tab Bulanan rincian akun: bulan-bulan tahun terpilih dan jumlah per
 * tahun untuk satu akun, terbaru dulu. RPC-nya mengembalikan semua akun, jadi
 * pindah akun tidak memuat ulang. Tanpa RPC dihitung dari riwayat akun; bulan
 * yang lebih tua dari riwayat termuat tidak diketahui (`unknown`).
 */
export function useAccountPeriods(account: Readonly<Ref<Account>>, year: Readonly<Ref<number>>) {
  const { monthStartDay } = useActiveBook();
  const id = computed(() => account.value.id);
  const monthly = useAccountYear(year, ref(12));
  const yearly = useAccountYears();

  /** false hanya kalau RPC terbukti belum ada (bukan saat memuat) */
  const available = computed(() => monthly.query.data.value?.byAccount !== null);
  const ledger = useAccountLedger(
    id,
    ref(LEDGER_LIMIT),
    computed(() => !available.value),
  );
  function fromHistory(plan: MonthPlan) {
    const list = ledger.data.value;
    if (!list) return null;
    return fromLedger(list, account.value.opening_balance, list.length < LEDGER_LIMIT, plan);
  }

  const balances = computed(() =>
    available.value
      ? (monthly.byAccount.value?.get(id.value) ?? null)
      : fromHistory(monthPlan(year.value, 12, 12, monthStartDay.value)),
  );
  const months = computed(() => movedMonths(balances.value ?? []));
  const unknown = computed(() => (balances.value ?? []).includes(null));

  const years = computed(() => {
    if (!available.value)
      return yearBalances(fromHistory(yearly.plan.value) ?? [], yearly.plan.value.years);
    const data = yearly.query.data.value;
    return data ? yearBalances(data.byAccount?.get(id.value) ?? [], data.plan.years) : [];
  });

  const error = computed(() =>
    balances.value ? null : (monthly.query.error.value ?? ledger.error.value),
  );
  /** Belum ada angka, atau masih angka tahun sebelumnya yang kebetulan kosong */
  const loading = computed(
    () =>
      !error.value &&
      (!balances.value || (monthly.query.isPlaceholderData.value && !months.value.length)),
  );

  return { months, years, available, unknown, error, loading };
}
