import { describe, expect, it } from 'vitest';
import { changesByGroup, extraLines, type BalanceCut } from './accountNet';

const FROM = '2026-09-30T17:00:00.000Z';
const TO = '2026-10-31T17:00:00.000Z';
const at = (cut: string, account_id: string, balance: number, inflow = 0, outflow = 0) =>
  ({ account_id, cut, balance, inflow, outflow }) satisfies BalanceCut;
const account = (id: string, group_id: string, archived = false) => ({
  id,
  name: id.toUpperCase(),
  group_id,
  archived,
});
const groups = [{ id: 'bank' }, { id: 'card' }, { id: 'cash' }];

describe('perubahan saldo per grup', () => {
  const rows = [
    at('2026-09-30T17:00:00+00:00', 'bca', 9_000_000),
    // Format waktu dari Postgres berbeda dengan ISO client
    at('2026-10-31T17:00:00+00:00', 'bca', 12_000_000, 10_000_000, 7_000_000),
    at('2026-10-31T17:00:00+00:00', 'jago', 3_000_000, 3_000_000, 0),
    at('2026-10-31T17:00:00+00:00', 'visa', -500_000, 0, 500_000),
    at('2026-10-31T17:00:00+00:00', 'dompet', 50_000, 20_000, 20_000),
  ];
  const accounts = [
    account('jago', 'bank', true),
    account('bca', 'bank'),
    account('visa', 'card'),
    account('dompet', 'cash'),
  ];
  const out = changesByGroup(rows, TO, accounts, groups);

  it('memakai batas akhir periode dan urutan tab Akun', () => {
    expect(out.map((g) => g.group.id)).toEqual(['bank', 'card']);
    expect(out[0]!.accounts).toEqual([
      { id: 'jago', name: 'JAGO', archived: true, change: 3_000_000, end: 3_000_000 },
      { id: 'bca', name: 'BCA', archived: false, change: 3_000_000, end: 12_000_000 },
    ]);
  });

  it('subtotal grup, termasuk yang minus', () => {
    expect(out.map((g) => g.change)).toEqual([6_000_000, -500_000]);
  });

  it('akun tanpa perubahan dan grup kosong dibuang', () => {
    expect(changesByGroup(rows, FROM, accounts, groups)).toEqual([]);
  });
});

describe('pembeda selisih dan perubahan saldo', () => {
  it('merinci penyebabnya dan membuang yang 0', () => {
    const lines = extraLines(6_000_000, 5_797_500, {
      fees: -2_500,
      adjustments: 0,
      offsets: -200_000,
    });
    expect(lines.map((l) => [l.key, l.value])).toEqual([
      ['fees', -2_500],
      ['offsets', -200_000],
    ]);
  });

  it('kosong kalau sudah cocok', () => {
    expect(extraLines(100, 100, { fees: 0, adjustments: 0, offsets: 0 })).toEqual([]);
    expect(extraLines(100, 100, null)).toEqual([]);
  });

  it('pembeda yang saling menghapus tetap dirinci', () => {
    const lines = extraLines(100, 100, { fees: -5, adjustments: 5, offsets: 0 });
    expect(lines).toHaveLength(2);
  });

  it('tanpa RPC: satu baris gabungan', () => {
    expect(extraLines(6_000_000, 5_997_500, null)).toEqual([
      { key: 'other', label: 'Biaya transfer, koreksi, dll.', value: -2_500 },
    ]);
  });

  it('sisa yang tidak terjelaskan tidak disembunyikan', () => {
    const lines = extraLines(100, 80, { fees: -5, adjustments: 0, offsets: 0 });
    expect(lines.at(-1)).toEqual({ key: 'other', label: 'Lainnya', value: -15 });
  });
});
