import { useAccounts } from './useAccounts';

/**
 * Akun yang rinciannya tampil di kolom kanan saat /accounts dibuka di layar
 * lebar: yang terakhir dibuka, atau akun pertama di daftar.
 */
export function usePickedAccount() {
  const { accounts, grouped } = useAccounts();
  const pickedId = useState<string | null>('acc:picked', () => null);
  const picked = computed(() => {
    const all = accounts.data.value ?? [];
    const first = grouped.value.find((g) => g.accounts.length)?.accounts[0];
    return all.find((a) => a.id === pickedId.value) ?? first ?? all[0] ?? null;
  });
  function pick(id: string) {
    pickedId.value = id;
  }
  return { picked, pick };
}
