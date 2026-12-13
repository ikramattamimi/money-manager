import { describe, expect, it } from 'vitest';
import { planMove, planUndo } from './move';

const all = [
  { id: 'A', parent_id: null },
  { id: 'a1', parent_id: 'A' },
  { id: 'a2', parent_id: 'A' },
  { id: 'B', parent_id: null },
  { id: 'b1', parent_id: 'B' },
  { id: 'C', parent_id: null },
];

describe('planMove', () => {
  it('memindahkan sub ke induk lain', () => {
    const plan = planMove(all, ['a1'], 'B');
    expect(plan.steps).toEqual([{ ids: ['a1'], parentId: 'B' }]);
    expect(plan.before.get('a1')).toBe('A');
    expect(plan.carried).toBe(0);
  });

  it('menjadikan sub kategori utama', () => {
    expect(planMove(all, ['b1'], null).steps).toEqual([{ ids: ['b1'], parentId: null }]);
  });

  it('kategori utama jadi sub membawa seluruh subnya, sub dipindah dulu', () => {
    const plan = planMove(all, ['A'], 'B');
    expect(plan.steps).toEqual([
      { ids: ['a1', 'a2'], parentId: 'B' },
      { ids: ['A'], parentId: 'B' },
    ]);
    expect(plan.moved).toBe(1);
    expect(plan.carried).toBe(2);
  });

  it('sub yang ikut dipilih bersama induknya tidak dobel', () => {
    const plan = planMove(all, ['A', 'a1'], 'C');
    expect(plan.steps).toEqual([
      { ids: ['a1', 'a2'], parentId: 'C' },
      { ids: ['A'], parentId: 'C' },
    ]);
    expect(plan.moved).toBe(2);
    expect(plan.carried).toBe(1);
  });

  it('melewati kategori yang sudah di induk tujuan atau tujuan itu sendiri', () => {
    expect(planMove(all, ['B', 'b1'], 'B').steps).toEqual([]);
  });

  it('urungkan: kategori utama dikembalikan dulu', () => {
    const plan = planMove(all, ['A'], 'B');
    expect(planUndo(plan.before)).toEqual([
      { ids: ['A'], parentId: null },
      { ids: ['a1', 'a2'], parentId: 'A' },
    ]);
  });
});
