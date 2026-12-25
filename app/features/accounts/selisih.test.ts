import { describe, expect, it } from 'vitest';
import { accountSelisih, type SelisihTx } from './selisih';

const tx = (id: string, t: Partial<SelisihTx>): SelisihTx => ({
  id,
  occurred_at: '2026-12-11T03:00:00Z',
  created_at: '2026-12-11T03:00:00Z',
  type: 'expense',
  amount: 0,
  fee: 0,
  note: '',
  account_id: 'a',
  to_account_id: null,
  is_adjustment: false,
  ...t,
});
const link = (id: string, amount: number, occurredAt = '2026-12-12T03:00:00Z', note = '') => [
  { id, note, occurredAt, amount, accountId: 'b' },
];
const NAMES: Record<string, string> = { a: 'BCA', b: 'Gopay' };
const run = (rows: SelisihTx[]) => accountSelisih(rows, 'a', (id) => NAMES[id]!, 25);

describe('selisih akun, sama dengan Statistik', () => {
  it('tanpa kaitan: sama dengan uang keluar masuk, tanpa rincian', () => {
    const rows = [
      tx('1', { type: 'income', amount: 1000 }),
      tx('2', { amount: 300 }),
      tx('3', { type: 'transfer', amount: 200, to_account_id: 'b' }),
      tx('4', { type: 'transfer', amount: 50, account_id: 'b', to_account_id: 'a', fee: 5 }),
    ];
    expect(run(rows)).toEqual({ net: 550, flow: 550, lines: [] });
  });

  it('pengeluaran yang diganti di periode lain: tanggal, akun, dan periodenya', () => {
    const rows = [
      tx('1', { type: 'income', amount: 428400 }),
      // 25 Des 00:00 WIB = periode Januari kalau bulan mulai tanggal 25
      tx('2', {
        amount: 595000,
        note: 'bubat',
        linked: link('lain', 500000, '2026-12-24T17:00:00Z'),
      }),
    ];
    expect(run(rows)).toEqual({
      net: 333400,
      flow: -166600,
      lines: [
        {
          key: '2:lain',
          txId: '2',
          label: 'bubat',
          detail: '11 Des',
          amount: 500000,
          other: { txId: 'lain', label: 'Diganti', detail: '25 Des di Gopay (periode Jan 2027)' },
        },
      ],
    });
  });

  it('refund untuk pengeluaran lain dikurangkan', () => {
    const rows = [
      tx('1', {
        type: 'income',
        amount: 682097,
        note: 'refund',
        linked: link('lain', 682097, '2026-11-18T15:56:00Z', 'gadget'),
      }),
      tx('2', { amount: 594875 }),
    ];
    const s = run(rows);
    expect(s.net).toBe(-594875);
    expect(s.lines[0]).toMatchObject({
      label: 'refund',
      amount: -682097,
      other: { label: 'Pengganti gadget', detail: '18 Nov di Gopay (periode Nov 2026)' },
    });
  });

  it('pasangan di akun lain tapi periode sama: periode tidak disebut', () => {
    const s = run([tx('1', { amount: 100, linked: link('lain', 60) })]);
    expect(s.lines[0]).toMatchObject({
      label: 'Pengeluaran',
      other: { label: 'Diganti', detail: '12 Des di Gopay' },
    });
  });

  it('pengeluaran dan penggantinya di sini juga: saling menghapus', () => {
    const rows = [
      tx('1', { amount: 100, linked: link('2', 60) }),
      tx('2', { type: 'income', amount: 60, linked: link('1', 60) }),
    ];
    expect(run(rows)).toEqual({ net: -40, flow: -40, lines: [] });
  });

  it('koreksi saldo dan biaya transfer tidak dihitung', () => {
    const s = run([
      tx('1', { type: 'income', amount: 17701, is_adjustment: true }),
      tx('2', { type: 'transfer', amount: 1000, fee: 25, to_account_id: 'b' }),
    ]);
    expect(s).toMatchObject({ net: -1000, flow: 16676 });
    expect(s.lines.map((l) => [l.txId, l.label, l.amount])).toEqual([
      ['1', 'Koreksi saldo', -17701],
      ['2', 'Biaya transfer', 25],
    ]);
  });
});
