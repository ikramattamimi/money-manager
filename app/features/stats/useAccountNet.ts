import { useQuery } from '@tanstack/vue-query';
import { useAccounts } from '@/features/accounts/useAccounts';
import { keepWithinBook, useActiveBook } from '@/features/books/useActiveBook';
import { accountNets } from './accountNet';
import { statsApi } from './api';
import { statsKeys, useStatsPeriod } from './useStats';

/** Selisih periode terpilih per akun; jumlahnya sama dengan selisih di header */
export function useAccountNet() {
  const { bookId } = useActiveBook();
  const { bounds } = useStatsPeriod();
  const { accounts, style } = useAccounts();

  const query = useQuery({
    queryKey: computed(() =>
      statsKeys.accountNet(bookId.value, bounds.value.from, bounds.value.to),
    ),
    queryFn: () => statsApi.accountNet(bookId.value!, bounds.value.from, bounds.value.to),
    enabled: computed(() => !!bookId.value),
    placeholderData: keepWithinBook(bookId),
  });
  /** null = masih memuat */
  const list = computed(() =>
    query.data.value && accounts.data.value
      ? accountNets(query.data.value, accounts.data.value)
      : null,
  );
  return { query, list, bounds, style };
}
