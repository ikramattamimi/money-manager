import { describe, expect, it } from 'vitest';
import { placeNet, type BalanceCut } from './accountNet';

const TO = '2026-10-31T17:00:00.000Z';
const at = (
  account_id: string,
  inflow: number,
  outflow: number,
  cut = '2026-10-31T17:00:00+00:00',
) => ({ account_id, cut, inflow, outflow }) satisfies BalanceCut;
const account = (id: string, archived = false) => ({ id, name: id.toUpperCase(), archived });

describe('selisih ada di akun mana', () => {
  const accounts = [account('jago'), account('bca'), account('visa'), account('dompet', true)];
  // Batas awal memakai format waktu Postgres dan harus diabaikan
  const rows = [
    at('bca', 99, 0, '2026-09-30T17:00:00+00:00'),
    at('jago', 3_000_000, 0),
    at('bca', 10_000_000, 6_152_500),
    at('visa', 0, 750_000),
    at('dompet', 20_000, 20_000),
  ];

  it('hanya akun yang bertambah, terbesar dulu', () => {
    const { gains } = placeNet(6_000_000, rows, TO, accounts);
    expect(gains.map((g) => [g.name, g.gain])).toEqual([
      ['BCA', 3_847_500],
      ['JAGO', 3_000_000],
    ]);
  });

  it('kenaikan + sisa selalu sama dengan selisih', () => {
    const { gains, rest } = placeNet(6_000_000, rows, TO, accounts);
    expect(rest).toBe(-847_500);
    expect(gains.reduce((s, g) => s + g.gain, 0) + rest).toBe(6_000_000);
  });

  it('akun diarsipkan yang bertambah tetap ikut', () => {
    const { gains } = placeNet(5, [at('dompet', 5, 0)], TO, accounts);
    expect(gains).toEqual([{ id: 'dompet', name: 'DOMPET', archived: true, gain: 5 }]);
  });

  it('tidak ada yang bertambah: seluruh selisih jadi sisa', () => {
    expect(placeNet(-750_000, [at('visa', 0, 750_000)], TO, accounts)).toEqual({
      gains: [],
      rest: -750_000,
    });
  });
});
