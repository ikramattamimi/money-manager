import { balanceEffects } from './effects';

type Effect = Parameters<typeof balanceEffects>[0];

/**
 * Saldo akun sesudah transaksi yang sedang diisi disimpan. `before` = transaksi
 * lama yang sedang diubah; pengaruhnya ke saldo dibatalkan dulu.
 */
export function balanceAfter(
  balance: number,
  accountId: string,
  next: Effect,
  before: Effect | null = null,
): number {
  const old = before ? (balanceEffects(before).get(accountId) ?? 0) : 0;
  return balance - old + (balanceEffects(next).get(accountId) ?? 0);
}
