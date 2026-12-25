import type { Transaction } from '@/features/transactions/api';
import { jakartaParts, MONTHS_SHORT, periodOf } from '@/lib/time';
import { deltaFor } from './months';

/*
 * Selisih satu akun di satu periode, dengan aturan yang sama seperti Selisih di
 * Statistik (RPC period_account_net): bagian yang dikaitkan reimburse/utang,
 * biaya transfer, dan koreksi saldo tidak dihitung. Kalau hasilnya berbeda dari
 * uang yang keluar masuk, `lines` merinci bedanya per transaksi.
 */

export type SelisihTx = Pick<
  Transaction,
  | 'id'
  | 'type'
  | 'amount'
  | 'fee'
  | 'note'
  | 'account_id'
  | 'to_account_id'
  | 'is_adjustment'
  | 'linked'
  | 'occurred_at'
  | 'created_at'
>;

/** Satu transaksi yang membuat Selisih berbeda dari uang keluar masuk */
export interface SelisihLine {
  key: string;
  txId: string;
  label: string;
  detail?: string;
  amount: number;
  /** Pasangan kaitannya: tanggal, akun, dan periodenya */
  other?: { txId: string; label: string; detail: string };
}

export interface AccountSelisih {
  /** Sama dengan angka akun ini di Statistik; = flow + jumlah lines */
  net: number;
  /** Setoran − penarikan */
  flow: number;
  lines: SelisihLine[];
}

function shortDate(value: string): string {
  const { day, month } = jakartaParts(value);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

/** `rows` = transaksi akun ini di periode itu */
export function accountSelisih(
  rows: readonly SelisihTx[],
  accountId: string,
  accountName: (id: string) => string,
  startDay = 1,
): AccountSelisih {
  // Pengeluaran dan penggantinya sama-sama ada di sini: saling menghapus
  const here = new Set(rows.filter((t) => !t.is_adjustment).map((t) => t.id));

  /** "25 Des di BCA (periode Jan 2027)"; periode hanya kalau berbeda */
  function where(other: NonNullable<SelisihTx['linked']>[number], own: string): string {
    const account = other.accountId ? ` di ${accountName(other.accountId)}` : '';
    const a = periodOf(other.occurredAt, startDay);
    const b = periodOf(own, startDay);
    const period =
      a.year === b.year && a.month === b.month
        ? ''
        : ` (periode ${MONTHS_SHORT[a.month - 1]} ${a.year})`;
    return `${shortDate(other.occurredAt)}${account}${period}`;
  }

  const lines: SelisihLine[] = [];
  let flow = 0;
  for (const t of rows) {
    const delta = deltaFor(t, accountId);
    flow += delta;
    const date = shortDate(t.occurred_at);
    if (t.is_adjustment) {
      if (delta)
        lines.push({
          key: t.id,
          txId: t.id,
          label: 'Koreksi saldo',
          detail: date,
          amount: -delta,
        });
    } else if (t.type === 'transfer') {
      if (t.account_id === accountId && t.fee)
        lines.push({
          key: t.id,
          txId: t.id,
          label: 'Biaya transfer',
          detail: date,
          amount: t.fee,
        });
    } else {
      const expense = t.type === 'expense';
      for (const other of t.linked ?? []) {
        if (here.has(other.id)) continue;
        lines.push({
          key: `${t.id}:${other.id}`,
          txId: t.id,
          label: t.note || (expense ? 'Pengeluaran' : 'Pemasukan'),
          detail: date,
          amount: expense ? other.amount : -other.amount,
          other: {
            txId: other.id,
            label: expense
              ? `Diganti${other.note ? ` oleh ${other.note}` : ''}`
              : `Pengganti ${other.note || 'pengeluaran'}`,
            detail: where(other, t.occurred_at),
          },
        });
      }
    }
  }

  return { net: lines.reduce((sum, l) => sum + l.amount, flow), flow, lines };
}
