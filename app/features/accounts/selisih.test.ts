import { describe, expect, it } from 'vitest';
import { accountSelisih, type SelisihTx } from './selisih';

const tx = (id: string, t: Partial<SelisihTx>): SelisihTx => ({
  id,
  occurred_at: '2026-12-11T03:00:00Z',
  created_at: '2026-12-11T03:00:00Z',
  type: 'expense',
  amount: 0,
  fee: 0,
  account_id: 'a',
  to_account_id: null,
  is_adjustment: false,
  ...t,
});
const link = (id: string, amount: number) => [{ id, note: '', occurredAt: '', amount }];
// Spasi setelah "Rp" bisa berupa spasi tak terputus
const plain = (s: string | null) => s?.replace(/\s/g, ' ');

describe('selisih akun, sama dengan Statistik', () => {
  it('tanpa kaitan: sama dengan uang keluar masuk, tanpa keterangan', () => {
    const rows = [
      tx('1', { type: 'income', amount: 1000 }),
      tx('2', { amount: 300 }),
      tx('3', { type: 'transfer', amount: 200, to_account_id: 'b' }),
      tx('4', { type: 'transfer', amount: 50, account_id: 'b', to_account_id: 'a', fee: 5 }),
    ];
    expect(accountSelisih(rows, 'a')).toEqual({ net: 550, flow: 550, note: null });
  });

  it('pengeluaran yang diganti di periode lain ditambahkan kembali', () => {
    const rows = [
      tx('1', { type: 'income', amount: 428400 }),
      tx('2', { amount: 595000, linked: link('lain', 500000) }),
    ];
    const s = accountSelisih(rows, 'a');
    expect(s).toMatchObject({ net: 333400, flow: -166600 });
    expect(plain(s.note)).toBe(
      'Uang keluar masuk −Rp 166.600, ditambah Rp 500.000 yang diganti di periode/akun lain.',
    );
  });

  it('refund untuk pengeluaran lain dikurangkan', () => {
    const rows = [
      tx('1', { type: 'income', amount: 682097, linked: link('lain', 682097) }),
      tx('2', { amount: 594875 }),
    ];
    const s = accountSelisih(rows, 'a');
    expect(s).toMatchObject({ net: -594875, flow: 87222 });
    expect(plain(s.note)).toContain('dikurangi Rp 682.097 pengganti pengeluaran');
  });

  it('pengeluaran dan penggantinya di sini juga: saling menghapus', () => {
    const rows = [
      tx('1', { amount: 100, linked: link('2', 60) }),
      tx('2', { type: 'income', amount: 60, linked: link('1', 60) }),
    ];
    expect(accountSelisih(rows, 'a')).toEqual({ net: -40, flow: -40, note: null });
  });

  it('koreksi saldo dan biaya transfer tidak dihitung', () => {
    const rows = [
      tx('1', { type: 'income', amount: 17701, is_adjustment: true }),
      tx('2', { type: 'transfer', amount: 1000, fee: 25, to_account_id: 'b' }),
    ];
    const s = accountSelisih(rows, 'a');
    expect(s).toMatchObject({ net: -1000, flow: 16676 });
    expect(plain(s.note)).toBe(
      'Uang keluar masuk +Rp 16.676, ditambah biaya transfer Rp 25, dikurangi koreksi saldo Rp 17.701.',
    );
  });
});
