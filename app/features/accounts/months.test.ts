import { describe, expect, it } from 'vitest';
import {
  deltaFor,
  flowByDay,
  fromBalancesAt,
  fromLedger,
  monthPlan,
  movedMonths,
  runningBalances,
  yearBalances,
  yearPlan,
  type MonthBalance,
  type TxLike,
} from './months';

describe('rencana bulan', () => {
  it('6 bulan sampai Oktober, batas di awal tiap periode WIB', () => {
    const plan = monthPlan(2026, 10, 3);
    expect(plan.months).toEqual([
      { year: 2026, month: 8 },
      { year: 2026, month: 9 },
      { year: 2026, month: 10 },
    ]);
    expect(plan.cuts).toEqual([
      '2026-07-31T17:00:00.000Z',
      '2026-08-31T17:00:00.000Z',
      '2026-09-30T17:00:00.000Z',
      '2026-10-31T17:00:00.000Z',
    ]);
  });

  it('melewati pergantian tahun', () => {
    expect(monthPlan(2026, 1, 2).months).toEqual([
      { year: 2025, month: 12 },
      { year: 2026, month: 1 },
    ]);
  });
});

describe('hasil RPC saldo per batas', () => {
  it('jadi saldo awal, akhir, masuk, keluar per bulan', () => {
    const plan = monthPlan(2026, 10, 2);
    const row = (cut: string, balance: number, inflow = 0, outflow = 0) => ({
      account_id: 'a',
      cut,
      balance,
      inflow,
      outflow,
    });
    const map = fromBalancesAt(
      [
        row('2026-08-31T17:00:00+00:00', 100),
        row('2026-09-30T17:00:00+00:00', 150, 80, 30),
        row('2026-10-31T17:00:00+00:00', 120, 0, 30),
      ],
      plan,
    );
    expect(map.get('a')).toEqual([
      { year: 2026, month: 9, start: 100, end: 150, inflow: 80, outflow: 30 },
      { year: 2026, month: 10, start: 150, end: 120, inflow: 0, outflow: 30 },
    ]);
  });
});

describe('cadangan dari riwayat akun', () => {
  const plan = monthPlan(2026, 10, 2);
  // Terbaru dulu, saldo awal 1000
  const rows = [
    { occurred_at: '2026-10-05T03:00:00Z', delta: -200, balance_after: 1300 },
    { occurred_at: '2026-09-20T03:00:00Z', delta: 500, balance_after: 1500 },
  ];

  it('riwayat lengkap: bulan tanpa transaksi memakai saldo awal', () => {
    expect(fromLedger(rows, 1000, true, plan)).toEqual([
      { year: 2026, month: 9, start: 1000, end: 1500, inflow: 500, outflow: 0 },
      { year: 2026, month: 10, start: 1500, end: 1300, inflow: 0, outflow: 200 },
    ]);
  });

  it('riwayat terpotong: bulan yang lebih tua tidak diketahui', () => {
    const result = fromLedger(rows.slice(0, 1), 1000, false, plan);
    expect(result[0]).toBeNull();
    expect(result[1]).toBeNull();
  });
});

const period = (year: number, month: number, p: Partial<MonthBalance> = {}): MonthBalance => ({
  year,
  month,
  start: 0,
  end: 0,
  inflow: 0,
  outflow: 0,
  ...p,
});

describe('bulan di tab Bulanan', () => {
  it('hanya yang ada gerakannya, terbaru dulu', () => {
    const list = [
      period(2026, 1, { end: 500 }),
      period(2026, 2, { end: 700, inflow: 200 }),
      null,
      period(2026, 4, { end: 600, outflow: 100 }),
    ];
    expect(movedMonths(list).map((m) => m.month)).toEqual([4, 2]);
  });
});

describe('jumlah per tahun', () => {
  it('batas di awal periode Januari tiap tahun', () => {
    const plan = yearPlan([2026, 2025]);
    expect(plan.years).toEqual([2025, 2026]);
    expect(plan.cuts).toEqual([
      '2024-12-31T17:00:00.000Z',
      '2025-12-31T17:00:00.000Z',
      '2026-12-31T17:00:00.000Z',
    ]);
  });

  it('awal bulan 25: tahun mulai 25 Desember sebelumnya', () => {
    expect(yearPlan([2026], 25).cuts).toEqual([
      '2025-12-24T17:00:00.000Z',
      '2026-12-24T17:00:00.000Z',
    ]);
  });

  it('tahun kosong di antaranya jadi satu masa dan tidak ditampilkan', () => {
    const plan = yearPlan([2006, 2025, 2026]);
    expect(plan.cuts).toHaveLength(5);
    const cells = [
      [0, 0, 0],
      [100, 100, 0],
      [100, 0, 0],
      [150, 80, 30],
      [150, 0, 0],
    ];
    const rows = plan.cuts.map((cut, i) => {
      const [balance, inflow, outflow] = cells[i] as [number, number, number];
      return { account_id: 'a', cut, balance, inflow, outflow };
    });
    const periods = fromBalancesAt(rows, plan).get('a')!;
    expect(yearBalances(periods, plan.years)).toEqual([
      period(2026, 1, { start: 150, end: 150 }),
      period(2025, 1, { start: 100, end: 150, inflow: 80, outflow: 30 }),
      period(2006, 1, { end: 100, inflow: 100 }),
    ]);
  });

  it('tahun sebelum gerakan pertama dan tahun tanpa saldo dilewati', () => {
    const list = [
      period(2022, 1, { start: 500, end: 500 }), // hanya saldo awal
      period(2023, 1, { start: 500, outflow: 500 }),
      period(2024, 1), // sudah kosong
      period(2025, 1, { end: 200, inflow: 200 }),
    ];
    const years = [2022, 2023, 2024, 2025];
    expect(yearBalances(list, years).map((y) => y.year)).toEqual([2025, 2023]);
    expect(yearBalances(list.slice(0, 1), years)).toEqual([]);
  });

  it('tanpa RPC: dari riwayat akun, tahun yang tidak lengkap dilewati', () => {
    const rows = [
      { occurred_at: '2026-03-01T03:00:00Z', delta: -200, balance_after: 1300 },
      { occurred_at: '2025-06-01T03:00:00Z', delta: 500, balance_after: 1500 },
    ];
    const plan = yearPlan([2025, 2026]);
    expect(yearBalances(fromLedger(rows, 1000, true, plan), plan.years)).toEqual([
      period(2026, 1, { start: 1500, end: 1300, outflow: 200 }),
      period(2025, 1, { start: 1000, end: 1500, inflow: 500 }),
    ]);
    expect(
      yearBalances(fromLedger(rows, 1000, false, plan), plan.years).map((y) => y.year),
    ).toEqual([2026]);
  });
});

const tx = (id: string, at: string, t: Partial<TxLike>): TxLike => ({
  id,
  occurred_at: at,
  created_at: at,
  type: 'expense',
  amount: 0,
  fee: 0,
  account_id: 'a',
  to_account_id: null,
  ...t,
});

describe('masuk/keluar per hari', () => {
  it('termasuk transfer, dikelompokkan menurut hari WIB', () => {
    const list = [
      tx('gaji', '2026-10-01T18:00:00Z', { type: 'income', amount: 300 }), // 2 Okt 01.00 WIB
      tx('kirim', '2026-10-02T03:00:00Z', {
        type: 'transfer',
        amount: 100,
        fee: 5,
        to_account_id: 'b',
      }),
      tx('terima', '2026-10-03T03:00:00Z', {
        type: 'transfer',
        amount: 40,
        account_id: 'b',
        to_account_id: 'a',
      }),
    ];
    expect(flowByDay(list, 'a')).toEqual({
      '2026-10-02': { income: 300, expense: 105 },
      '2026-10-03': { income: 40, expense: 0 },
    });
  });
});

describe('saldo berjalan', () => {
  it('transfer keluar termasuk biaya, transfer masuk menambah', () => {
    expect(deltaFor(tx('1', '', { type: 'transfer', amount: 100, fee: 5 }), 'a')).toBe(-105);
    expect(
      deltaFor(
        tx('1', '', { type: 'transfer', amount: 100, account_id: 'b', to_account_id: 'a' }),
        'a',
      ),
    ).toBe(100);
  });

  it('mundur dari saldo akhir, terbaru dulu', () => {
    const list = [
      tx('old', '2026-10-01T03:00:00Z', { type: 'income', amount: 300 }),
      tx('new', '2026-10-02T03:00:00Z', { amount: 50 }),
    ];
    const map = runningBalances(list, 'a', 1000);
    expect(map.get('new')).toBe(1000);
    expect(map.get('old')).toBe(1050);
  });
});
