import { describe, expect, it } from 'vitest';
import { balanceAfter } from './balance';

const transfer = (amount: number, fee = 0, from = 'bca', to: string | null = 'gopay') => ({
  type: 'transfer' as const,
  amount,
  fee,
  account_id: from,
  to_account_id: to,
});

describe('balanceAfter', () => {
  it('akun asal berkurang nominal dan biaya, akun tujuan bertambah nominal', () => {
    expect(balanceAfter(1_000_000, 'bca', transfer(300_000, 2_500))).toBe(697_500);
    expect(balanceAfter(185_000, 'gopay', transfer(300_000, 2_500))).toBe(485_000);
  });
  it('akun lain dan tujuan yang belum dipilih tidak berubah', () => {
    expect(balanceAfter(50_000, 'tunai', transfer(300_000))).toBe(50_000);
    expect(balanceAfter(50_000, 'gopay', transfer(300_000, 0, 'bca', null))).toBe(50_000);
  });
  it('mengubah transfer: pengaruh lama dibatalkan dulu', () => {
    const before = transfer(300_000, 2_500);
    expect(balanceAfter(697_500, 'bca', transfer(300_000, 2_500), before)).toBe(697_500);
    expect(balanceAfter(697_500, 'bca', transfer(100_000), before)).toBe(900_000);
  });
  it('arah ditukar saat mengubah', () => {
    const before = transfer(300_000);
    expect(balanceAfter(700_000, 'bca', transfer(300_000, 0, 'gopay', 'bca'), before)).toBe(
      1_300_000,
    );
  });
});
