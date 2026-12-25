import { useQuery } from '@tanstack/vue-query';
import { accountsApi, type AccountGroup } from '@/features/accounts/api';
import { accountKeys } from '@/features/accounts/keys';
import { useAccounts } from '@/features/accounts/useAccounts';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { changesByGroup, extraLines, type ExtraLine, type GroupChange } from './accountNet';
import { statsApi } from './api';
import { statsKeys, useStatsPeriod } from './useStats';

export interface AccountNetView {
  /** Batas periode yang tampil; dipakai untuk mengenali data lama saat memuat */
  key: string;
  net: number;
  groups: GroupChange<AccountGroup>[];
  /** Jumlah perubahan saldo semua akun */
  change: number;
  extras: ExtraLine[];
}

/**
 * Selisih periode terpilih dirinci per akun. Angkanya dari beberapa permintaan
 * yang selesai bergantian, jadi tampilan baru dipasang setelah semuanya datang
 * (`stale` = masih menampilkan yang lama). Kalau tidak, baris pembeda sempat
 * berisi angka dari dua periode yang tercampur.
 */
export function useAccountNet(net: Readonly<Ref<number>>, netReady: Readonly<Ref<boolean>>) {
  const { bookId } = useActiveBook();
  const { bounds } = useStatsPeriod();
  const { accounts, groups } = useAccounts();
  const enabled = computed(() => !!bookId.value);

  const balances = useQuery({
    queryKey: computed(() => accountKeys.between(bookId.value, bounds.value.from, bounds.value.to)),
    queryFn: () => accountsApi.balancesAt(bookId.value!, [bounds.value.from, bounds.value.to]),
    enabled,
    placeholderData: keepWithinBook(bookId),
  });
  const extras = useQuery({
    queryKey: computed(() => statsKeys.netExtras(bookId.value, bounds.value.from, bounds.value.to)),
    queryFn: () => statsApi.netExtras(bookId.value!, bounds.value.from, bounds.value.to),
    enabled,
    placeholderData: keepWithinBook(bookId),
  });

  const queries = [balances, extras, accounts, groups];
  const ready = computed(
    () => netReady.value && queries.every((q) => q.isSuccess.value && !q.isFetching.value),
  );
  const view = shallowRef<AccountNetView | null>(null);
  watch(bookId, () => (view.value = null));
  watchEffect(() => {
    if (!ready.value || !balances.data.value) return;
    const list = changesByGroup(
      balances.data.value,
      bounds.value.to,
      accounts.data.value ?? [],
      groups.data.value ?? [],
    );
    const change = list.reduce((s, g) => s + g.change, 0);
    view.value = {
      key: `${bounds.value.from}/${bounds.value.to}`,
      net: net.value,
      groups: list,
      change,
      extras: extraLines(net.value, change, extras.data.value ?? null),
    };
  });

  const stale = computed(
    () => !!view.value && view.value.key !== `${bounds.value.from}/${bounds.value.to}`,
  );
  const error = computed(() => queries.find((q) => q.error.value)?.error.value ?? null);
  /** RPC account_balances_at belum ada di database */
  const unavailable = computed(() => balances.isSuccess.value && balances.data.value === null);

  return { view, stale, error, unavailable, bounds };
}
