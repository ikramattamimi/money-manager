import { describe, expect, it } from 'vitest';
import { canOpenSub, parseCategoryRef, subCategoryParam } from './categoryRef';

describe('alamat rincian kategori', () => {
  it('membedakan kategori, umum, dan tanpa kategori', () => {
    expect(parseCategoryRef('abc')).toEqual({ id: 'abc', exact: false });
    expect(parseCategoryRef('umum-abc')).toEqual({ id: 'abc', exact: true });
    expect(parseCategoryRef('none')).toEqual({ id: null, exact: true });
  });

  it('baris (umum) tidak membuka alamat induknya sendiri', () => {
    expect(subCategoryParam('holiday', 'gf')).toBe('gf');
    const own = subCategoryParam('holiday', 'holiday');
    expect(own).not.toBe('holiday');
    expect(parseCategoryRef(own)).toEqual({ id: 'holiday', exact: true });
  });
});

describe('canOpenSub', () => {
  const gf = { id: 'gf' };
  const own = { id: 'holiday' };

  it('semua baris bisa dibuka kalau ada sub-kategori lain', () => {
    expect(canOpenSub('holiday', 'gf', [gf, own])).toBe(true);
    expect(canOpenSub('holiday', 'holiday', [gf, own])).toBe(true);
  });

  it('(umum) sendirian tidak bisa dibuka karena isinya sama dengan halaman ini', () => {
    expect(canOpenSub('holiday', 'holiday', [own])).toBe(false);
  });

  it('sub-kategori sendirian tetap bisa dibuka', () => {
    expect(canOpenSub('holiday', 'gf', [gf])).toBe(true);
  });
});
