/*
 * Isi Selisih di Statistik: selisih dirinci per akun. Angkanya dari RPC
 * period_account_net; di sini hanya digabung dengan nama akun dan diurutkan.
 */

export interface AccountNet {
  id: string;
  name: string;
  archived: boolean;
  net: number;
}

/**
 * Yang bertambah di atas, yang berkurang di bawah. Baris tanpa akun yang cocok
 * tetap ditampilkan, supaya jumlahnya selalu sama dengan selisih.
 */
export function accountNets(
  rows: readonly { account_id: string; net: number }[],
  accounts: readonly { id: string; name: string; archived: boolean }[],
): AccountNet[] {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return rows
    .map((r) => {
      const a = byId.get(r.account_id);
      return {
        id: r.account_id,
        name: a?.name ?? 'Akun lain',
        archived: a?.archived ?? false,
        net: r.net,
      };
    })
    .sort((a, b) => b.net - a.net);
}
