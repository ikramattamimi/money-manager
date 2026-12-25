import { useQuery } from '@tanstack/vue-query';
import { accountsApi } from '@/features/accounts/api';
import { accountKeys } from '@/features/accounts/keys';
import { useAccounts } from '@/features/accounts/useAccounts';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { placeNet, type NetPlacement } from './accountNet';
import { useStatsPeriod } from './useStats';

export interface AccountNetView extends NetPlacement {
  /** Batas periode yang tampil; dipakai untuk mengenali data lama saat memuat */
  key: string;
}

/**
 * Selisih periode terpilih ada di akun mana. Selisih dan saldo datang dari
 * permintaan berbeda yang selesai bergantian, jadi tampilan baru dipasang
 * setelah semuanya tiba (`stale` = masih menampilkan yang lama). Kalau tidak,
 * baris sisa sempat berisi angka dari dua periode yang tercampur.
 */
export function useAccountNet(net: Readonly<Ref<number>>, netReady: Readonly<Ref<boolean>>) {
  const { bookId } = useActiveBook();
  const { bounds } = useStatsPeriod();
  const { accounts, style } = useAccounts();

  const balances = useQuery({
    queryKey: computed(() => accountKeys.between(bookId.value, bounds.value.from, bounds.value.to)),
    queryFn: () => accountsApi.balancesAt(bookId.value!, [bounds.value.from, bounds.value.to]),
    enabled: computed(() => !!bookId.value),
    placeholderData: keepWithinBook(bookId),
  });

  const queries = [balances, accounts];
  const ready = computed(
    () => netReady.value && queries.every((q) => q.isSuccess.value && !q.isFetching.value),
  );
  const periodKey = computed(() => `${bounds.value.from}/${bounds.value.to}`);
  const view = shallowRef<AccountNetView | null>(null);
  watch(bookId, () => (view.value = null));
  watchEffect(() => {
    if (!ready.value || !balances.data.value) return;
    view.value = {
      key: periodKey.value,
      ...placeNet(net.value, balances.data.value, bounds.value.to, accounts.data.value ?? []),
    };
  });

  const stale = computed(() => !!view.value && view.value.key !== periodKey.value);
  const error = computed(() => queries.find((q) => q.error.value)?.error.value ?? null);
  /** RPC account_balances_at belum ada di database */
  const unavailable = computed(() => balances.isSuccess.value && balances.data.value === null);

  return { view, stale, error, unavailable, bounds, style };
}
