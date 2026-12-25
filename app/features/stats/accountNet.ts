/*
 * Rincian selisih per akun di Statistik: perubahan saldo tiap akun selama
 * periode, dan pembeda antara jumlahnya dengan selisih (pemasukan −
 * pengeluaran). Fungsi murni supaya bisa diuji tanpa Vue.
 */

export interface AccountLike {
  id: string;
  name: string;
  group_id: string;
  archived: boolean;
}

export interface BalanceCut {
  account_id: string;
  cut: string;
  balance: number;
  inflow: number;
  outflow: number;
}

export interface AccountChange {
  id: string;
  name: string;
  archived: boolean;
  /** Perubahan saldo selama periode (transfer, biaya, dan koreksi termasuk) */
  change: number;
  /** Saldo di akhir periode */
  end: number;
}

export interface GroupChange<G> {
  group: G;
  change: number;
  accounts: AccountChange[];
}

/**
 * Akun yang saldonya berubah, per grup. Urutan grup dan akun mengikuti masukan
 * (sama dengan tab Akun). Akun yang diarsipkan ikut, supaya jumlahnya utuh.
 * `rows` = account_balances_at dengan batas [awal, akhir periode].
 */
export function changesByGroup<G extends { id: string }>(
  rows: readonly BalanceCut[],
  to: string,
  accounts: readonly AccountLike[],
  groups: readonly G[],
): GroupChange<G>[] {
  // Batas dari database berformat lain ("+00:00"), jadi dicocokkan lewat waktunya
  const end = Date.parse(to);
  const byAccount = new Map(
    rows.filter((r) => Date.parse(r.cut) === end).map((r) => [r.account_id, r]),
  );
  return groups
    .map((group) => {
      const list = accounts
        .filter((a) => a.group_id === group.id)
        .flatMap((a): AccountChange[] => {
          const row = byAccount.get(a.id);
          const change = row ? row.inflow - row.outflow : 0;
          if (!row || !change) return [];
          return [{ id: a.id, name: a.name, archived: a.archived, change, end: row.balance }];
        });
      return { group, change: list.reduce((s, a) => s + a.change, 0), accounts: list };
    })
    .filter((g) => g.accounts.length > 0);
}

/** Hasil RPC period_net_extras; nilai bertanda, minus = saldo berkurang */
export interface NetExtras {
  fees: number;
  adjustments: number;
  offsets: number;
}

export interface ExtraLine {
  key: keyof NetExtras | 'other';
  label: string;
  value: number;
}

/**
 * Baris yang membuat perubahan saldo berbeda dari selisih; yang 0 dibuang.
 * `extras` null (RPC belum dipasang) = satu baris gabungan. Sisa yang tidak
 * terjelaskan tetap ditampilkan, jadi jumlahnya selalu cocok.
 */
export function extraLines(net: number, change: number, extras: NetExtras | null): ExtraLine[] {
  const known: ExtraLine[] = extras
    ? [
        { key: 'fees', label: 'Biaya transfer', value: extras.fees },
        { key: 'adjustments', label: 'Koreksi saldo', value: extras.adjustments },
        { key: 'offsets', label: 'Reimburse beda periode', value: extras.offsets },
      ]
    : [];
  const rest = change - net - known.reduce((s, l) => s + l.value, 0);
  return [
    ...known,
    {
      key: 'other' as const,
      label: extras ? 'Lainnya' : 'Biaya transfer, koreksi, dll.',
      value: rest,
    },
  ].filter((l) => l.value !== 0);
}
