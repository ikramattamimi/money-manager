import type { Transaction } from '@/features/transactions/api';
import { formatChange, formatRupiah } from '@/lib/format';
import { deltaFor } from './months';

/*
 * Selisih satu akun di satu periode, dengan aturan yang sama seperti Selisih di
 * Statistik (RPC period_account_net): bagian yang dikaitkan reimburse/utang,
 * biaya transfer, dan koreksi saldo tidak dihitung. Kalau hasilnya berbeda dari
 * uang yang keluar masuk, `note` menjelaskan bedanya.
 */

export type SelisihTx = Pick<
  Transaction,
  | 'id'
  | 'type'
  | 'amount'
  | 'fee'
  | 'account_id'
  | 'to_account_id'
  | 'is_adjustment'
  | 'linked'
  | 'occurred_at'
  | 'created_at'
>;

export interface AccountSelisih {
  /** Sama dengan angka akun ini di Statistik */
  net: number;
  /** Setoran − penarikan */
  flow: number;
  /** null kalau tidak ada yang perlu dijelaskan */
  note: string | null;
}

/** `rows` = transaksi akun ini di periode itu */
export function accountSelisih(rows: readonly SelisihTx[], accountId: string): AccountSelisih {
  // Pengeluaran dan penggantinya sama-sama ada di sini: saling menghapus
  const here = new Set(rows.filter((t) => !t.is_adjustment).map((t) => t.id));
  let flow = 0;
  let replaced = 0;
  let refunds = 0;
  let fees = 0;
  let corrections = 0;
  for (const t of rows) {
    const delta = deltaFor(t, accountId);
    flow += delta;
    if (t.is_adjustment) {
      corrections += delta;
    } else if (t.type === 'transfer') {
      if (t.account_id === accountId) fees += t.fee;
    } else {
      const elsewhere = (t.linked ?? [])
        .filter((l) => !here.has(l.id))
        .reduce((sum, l) => sum + l.amount, 0);
      if (t.type === 'expense') replaced += elsewhere;
      else refunds += elsewhere;
    }
  }

  const parts: string[] = [];
  if (replaced) parts.push(`ditambah ${formatRupiah(replaced)} yang diganti di periode/akun lain`);
  if (refunds)
    parts.push(`dikurangi ${formatRupiah(refunds)} pengganti pengeluaran di periode/akun lain`);
  if (fees) parts.push(`ditambah biaya transfer ${formatRupiah(fees)}`);
  if (corrections)
    parts.push(
      `${corrections > 0 ? 'dikurangi' : 'ditambah'} koreksi saldo ${formatRupiah(Math.abs(corrections))}`,
    );

  return {
    net: flow + replaced - refunds + fees - corrections,
    flow,
    note: parts.length ? `Uang keluar masuk ${formatChange(flow)}, ${parts.join(', ')}.` : null,
  };
}
