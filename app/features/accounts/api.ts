import type { Database, Tables, TablesInsert, TablesUpdate } from '@/lib/database.types';
import { useSupabase } from '@/lib/supabase';

export type AccountGroup = Tables<'account_groups'>;
export type AccountTotal = Tables<'account_totals'>;
export type AccountTotalMember = Tables<'account_total_members'>;
export type Account = Tables<'accounts'> & { balance: number };
export type LedgerRow = Database['public']['Functions']['account_ledger']['Returns'][number];
export type BalanceAt = Database['public']['Functions']['account_balances_at']['Returns'][number];

/** RPC belum dipasang di database (migrasi belum dijalankan) */
export const missingFunction = (code: string | undefined) =>
  code === 'PGRST202' || code === '42883';

export const accountsApi = {
  async groups(bookId: string): Promise<AccountGroup[]> {
    const { data, error } = await useSupabase()
      .from('account_groups')
      .select('*')
      .eq('book_id', bookId)
      .order('sort');
    if (error) throw new Error('Gagal memuat grup akun.', { cause: error });
    return data;
  },

  async createGroup(input: TablesInsert<'account_groups'>): Promise<AccountGroup> {
    const { data, error } = await useSupabase()
      .from('account_groups')
      .insert(input)
      .select()
      .single();
    if (error) throw new Error('Gagal menambah grup.', { cause: error });
    return data;
  },

  async updateGroup(id: string, patch: TablesUpdate<'account_groups'>): Promise<void> {
    const { error } = await useSupabase().from('account_groups').update(patch).eq('id', id);
    if (error) throw new Error('Gagal menyimpan grup.', { cause: error });
  },

  /** Hanya grup tanpa akun (termasuk yang diarsipkan) yang bisa dihapus */
  async deleteGroup(id: string): Promise<void> {
    const { error } = await useSupabase().from('account_groups').delete().eq('id', id);
    if (error)
      throw new Error(
        error.code === '23503'
          ? 'Grup masih berisi akun. Pindahkan akunnya dulu.'
          : 'Gagal menghapus grup.',
        { cause: error },
      );
  },

  /** Simpan urutan grup: setiap id mendapat sort sesuai posisinya */
  async reorderGroups(ids: string[]): Promise<void> {
    const supabase = useSupabase();
    const results = await Promise.all(
      ids.map((id, sort) => supabase.from('account_groups').update({ sort }).eq('id', id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error('Gagal menyimpan urutan grup.', { cause: failed.error });
  },

  async totals(bookId: string): Promise<AccountTotal[]> {
    const { data, error } = await useSupabase()
      .from('account_totals')
      .select('*')
      .eq('book_id', bookId)
      .order('sort')
      .order('created_at');
    if (error) throw new Error('Gagal memuat total akun.', { cause: error });
    return data;
  },

  async createTotal(input: TablesInsert<'account_totals'>): Promise<AccountTotal> {
    const { data, error } = await useSupabase()
      .from('account_totals')
      .insert(input)
      .select()
      .single();
    if (error) throw new Error('Gagal menambah total.', { cause: error });
    return data;
  },

  async updateTotal(id: string, patch: TablesUpdate<'account_totals'>): Promise<void> {
    const { error } = await useSupabase().from('account_totals').update(patch).eq('id', id);
    if (error) throw new Error('Gagal menyimpan total.', { cause: error });
  },

  /** Hapus total; keanggotaan akunnya ikut terhapus lewat kaskade (akunnya tetap) */
  async deleteTotal(id: string): Promise<void> {
    const { error } = await useSupabase().from('account_totals').delete().eq('id', id);
    if (error) throw new Error('Gagal menghapus total.', { cause: error });
  },

  /** Jadikan satu total yang tampil di halaman Transaksi (null = semua akun) */
  async setTransactionsTotal(bookId: string, id: string | null): Promise<void> {
    const supabase = useSupabase();
    const off = await supabase
      .from('account_totals')
      .update({ on_transactions: false })
      .eq('book_id', bookId)
      .eq('on_transactions', true);
    if (off.error) throw new Error('Gagal mengatur total.', { cause: off.error });
    if (!id) return;
    const { error } = await supabase
      .from('account_totals')
      .update({ on_transactions: true })
      .eq('id', id);
    if (error) throw new Error('Gagal mengatur total.', { cause: error });
  },

  async reorderTotals(ids: string[]): Promise<void> {
    const supabase = useSupabase();
    const results = await Promise.all(
      ids.map((id, sort) => supabase.from('account_totals').update({ sort }).eq('id', id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error('Gagal menyimpan urutan total.', { cause: failed.error });
  },

  /** Keanggotaan akun di total; satu akun bisa ada di banyak total */
  async members(bookId: string): Promise<AccountTotalMember[]> {
    const { data, error } = await useSupabase()
      .from('account_total_members')
      .select('*')
      .eq('book_id', bookId);
    if (error) throw new Error('Gagal memuat anggota total.', { cause: error });
    return data;
  },

  /** Masukkan banyak akun ke satu total */
  async addMembers(bookId: string, accountIds: string[], totalId: string): Promise<void> {
    if (!accountIds.length) return;
    const { error } = await useSupabase()
      .from('account_total_members')
      .upsert(
        accountIds.map((account_id) => ({ account_id, total_id: totalId, book_id: bookId })),
        { onConflict: 'account_id,total_id' },
      );
    if (error) throw new Error('Gagal mengubah total.', { cause: error });
  },

  /** Keluarkan banyak akun dari satu total */
  async removeMembers(accountIds: string[], totalId: string): Promise<void> {
    if (!accountIds.length) return;
    const { error } = await useSupabase()
      .from('account_total_members')
      .delete()
      .eq('total_id', totalId)
      .in('account_id', accountIds);
    if (error) throw new Error('Gagal mengubah total.', { cause: error });
  },

  /** Keluarkan banyak akun dari semua total */
  async clearMembers(accountIds: string[]): Promise<void> {
    if (!accountIds.length) return;
    const { error } = await useSupabase()
      .from('account_total_members')
      .delete()
      .in('account_id', accountIds);
    if (error) throw new Error('Gagal mengubah total.', { cause: error });
  },

  /** Gantikan seluruh keanggotaan satu akun dengan daftar total yang diberikan */
  async setMembers(bookId: string, accountId: string, totalIds: string[]): Promise<void> {
    const supabase = useSupabase();
    const del = await supabase.from('account_total_members').delete().eq('account_id', accountId);
    if (del.error) throw new Error('Gagal mengubah total.', { cause: del.error });
    if (!totalIds.length) return;
    const { error } = await supabase
      .from('account_total_members')
      .insert(totalIds.map((total_id) => ({ account_id: accountId, total_id, book_id: bookId })));
    if (error) throw new Error('Gagal mengubah total.', { cause: error });
  },

  /** Akun beserta saldonya (dari view account_balances, dihitung di database) */
  async list(bookId: string): Promise<Account[]> {
    const supabase = useSupabase();
    const [accounts, balances] = await Promise.all([
      supabase.from('accounts').select('*').eq('book_id', bookId).order('sort').order('name'),
      supabase.from('account_balances').select('account_id, balance').eq('book_id', bookId),
    ]);
    if (accounts.error) throw new Error('Gagal memuat akun.', { cause: accounts.error });
    if (balances.error) throw new Error('Gagal memuat saldo akun.', { cause: balances.error });
    const balanceOf = new Map(balances.data.map((b) => [b.account_id, b.balance ?? 0]));
    return accounts.data.map((a) => ({ ...a, balance: balanceOf.get(a.id) ?? a.opening_balance }));
  },

  async create(input: TablesInsert<'accounts'>): Promise<Tables<'accounts'>> {
    const { data, error } = await useSupabase().from('accounts').insert(input).select().single();
    if (error) throw new Error('Gagal menambah akun.', { cause: error });
    return data;
  },

  async update(id: string, patch: TablesUpdate<'accounts'>): Promise<void> {
    const { error } = await useSupabase().from('accounts').update(patch).eq('id', id);
    if (error) throw new Error('Gagal menyimpan akun.', { cause: error });
  },

  /** Ubah banyak akun sekaligus dengan isian yang sama (pilih banyak) */
  async updateMany(ids: string[], patch: TablesUpdate<'accounts'>): Promise<void> {
    if (!ids.length) return;
    const { error } = await useSupabase().from('accounts').update(patch).in('id', ids);
    if (error) throw new Error('Gagal mengubah akun.', { cause: error });
  },

  /** Simpan urutan baru: setiap id mendapat sort sesuai posisinya */
  async reorder(ids: string[]): Promise<void> {
    const supabase = useSupabase();
    const results = await Promise.all(
      ids.map((id, sort) => supabase.from('accounts').update({ sort }).eq('id', id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) throw new Error('Gagal menyimpan urutan akun.', { cause: failed.error });
  },

  /** Riwayat akun dengan saldo berjalan, terbaru dulu */
  async ledger(accountId: string, limit = 100, offset = 0): Promise<LedgerRow[]> {
    const { data, error } = await useSupabase().rpc('account_ledger', {
      p_account_id: accountId,
      p_limit: limit,
      p_offset: offset,
    });
    if (error) throw new Error('Gagal memuat riwayat akun.', { cause: error });
    return data;
  },

  /**
   * Saldo tiap akun di tiap batas waktu, plus masuk/keluar sejak batas
   * sebelumnya. null = RPC account_balances_at belum ada di database
   * (pemanggil memakai saldo sekarang atau riwayat akun).
   */
  async balancesAt(bookId: string, cuts: string[]): Promise<BalanceAt[] | null> {
    const { data, error } = await useSupabase().rpc('account_balances_at', {
      p_book_id: bookId,
      p_cuts: cuts,
    });
    if (error) {
      if (missingFunction(error.code)) return null;
      throw new Error('Gagal memuat saldo per bulan.', { cause: error });
    }
    return data;
  },

  /** Buat transaksi koreksi sebesar selisih; null kalau saldo sudah sama */
  async adjust(
    accountId: string,
    actual: number,
    asTransaction = false,
  ): Promise<Tables<'transactions'> | null> {
    // asTransaction: selisih dicatat sebagai pemasukan/pengeluaran biasa (masuk statistik)
    const { data, error } = await useSupabase().rpc('adjust_balance', {
      p_account_id: accountId,
      p_actual: actual,
      p_as_transaction: asTransaction,
    });
    if (error) throw new Error('Gagal menyesuaikan saldo.', { cause: error });
    return data && (data as Tables<'transactions'>).id ? (data as Tables<'transactions'>) : null;
  },
};
