import { describe, expect, it } from 'vitest';
import { accountNets } from './accountNet';

describe('selisih per akun', () => {
  const accounts = [
    { id: 'spay', name: 'Spay', archived: false },
    { id: 'bca', name: 'BCA', archived: false },
    { id: 'lama', name: 'Dompet lama', archived: true },
  ];
  const rows = [
    { account_id: 'spay', net: -594_875 },
    { account_id: 'bca', net: 333_400 },
    { account_id: 'lama', net: 1_000_000 },
  ];

  it('bertambah di atas, berkurang di bawah', () => {
    expect(accountNets(rows, accounts)).toEqual([
      { id: 'lama', name: 'Dompet lama', archived: true, net: 1_000_000 },
      { id: 'bca', name: 'BCA', archived: false, net: 333_400 },
      { id: 'spay', name: 'Spay', archived: false, net: -594_875 },
    ]);
  });

  it('akun yang tidak dikenal tetap ikut supaya jumlahnya utuh', () => {
    const out = accountNets([...rows, { account_id: 'x', net: 5 }], accounts);
    expect(out.reduce((s, a) => s + a.net, 0)).toBe(738_530);
    expect(out.find((a) => a.id === 'x')?.name).toBe('Akun lain');
  });
});
