import { formatPlain } from '@/lib/format';

// Util tampilan layar Akun. Fungsi murni supaya bisa diuji tanpa Vue.

/** Perubahan saldo tanpa "Rp": "+300.000", "−24.000", "0" */
export function formatMove(amount: number): string {
  return `${amount > 0 ? '+' : ''}${formatPlain(amount)}`;
}

/**
 * Bagi daftar berurutan jadi dua kolom (iPad tegak) tanpa mengubah urutannya:
 * dipotong di tempat yang membuat tinggi kedua kolom paling seimbang.
 */
export function splitColumns<T>(items: readonly T[], height: (item: T) => number): [T[], T[]] {
  const total = items.reduce((sum, item) => sum + height(item), 0);
  let left = 0;
  let cut = 0;
  let gap = total;
  items.forEach((item, i) => {
    left += height(item);
    const now = Math.abs(total - 2 * left);
    if (now > gap) return;
    gap = now;
    cut = i + 1;
  });
  return [items.slice(0, cut), items.slice(cut)];
}
