import { formatPlain } from '@/lib/format';

// Util tampilan layar Akun. Fungsi murni supaya bisa diuji tanpa Vue.

/** Perubahan saldo tanpa "Rp": "+300.000", "−24.000", "0" */
export function formatMove(amount: number): string {
  return `${amount > 0 ? '+' : ''}${formatPlain(amount)}`;
}
