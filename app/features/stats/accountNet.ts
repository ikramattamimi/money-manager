/*
 * Isi Selisih di Statistik: uang dari selisih (pemasukan − pengeluaran) ada di
 * akun mana. Fungsi murni supaya bisa diuji tanpa Vue.
 */

export interface AccountLike {
  id: string;
  name: string;
  archived: boolean;
}

export interface BalanceCut {
  account_id: string;
  cut: string;
  inflow: number;
  outflow: number;
}

export interface AccountGain {
  id: string;
  name: string;
  archived: boolean;
  /** Kenaikan saldo selama periode (transfer termasuk) */
  gain: number;
}

export interface NetPlacement {
  /** Akun yang uangnya bertambah, terbesar dulu */
  gains: AccountGain[];
  /**
   * Selisih dikurangi semua kenaikan: akun yang berkurang, biaya transfer,
   * koreksi saldo, dan reimburse beda periode. Jadi gains + rest = selisih.
   */
  rest: number;
}

/** `rows` = account_balances_at dengan batas [awal, akhir periode] */
export function placeNet(
  net: number,
  rows: readonly BalanceCut[],
  to: string,
  accounts: readonly AccountLike[],
): NetPlacement {
  // Batas dari database berformat lain ("+00:00"), jadi dicocokkan lewat waktunya
  const end = Date.parse(to);
  const changes = new Map(
    rows.filter((r) => Date.parse(r.cut) === end).map((r) => [r.account_id, r.inflow - r.outflow]),
  );
  const gains = accounts
    .map((a) => ({ id: a.id, name: a.name, archived: a.archived, gain: changes.get(a.id) ?? 0 }))
    .filter((a) => a.gain > 0)
    .sort((a, b) => b.gain - a.gain);
  return { gains, rest: net - gains.reduce((s, a) => s + a.gain, 0) };
}
