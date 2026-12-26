/*
 * Alamat rincian kategori (/stats/category/[id]):
 * - `<id>`       kategori itu beserta sub-kategorinya (sub-kategori tidak punya anak)
 * - `umum-<id>`  hanya transaksi yang dicatat langsung di kategori utama
 * - `none`       transaksi tanpa kategori
 */
const OWN = 'umum-';

export interface CategoryRef {
  /** null = tanpa kategori */
  id: string | null;
  /** Hanya transaksi yang kategorinya persis `id`, sub-kategori tidak ikut */
  exact: boolean;
}

export function parseCategoryRef(param: string): CategoryRef {
  if (param === 'none') return { id: null, exact: true };
  if (param.startsWith(OWN)) return { id: param.slice(OWN.length), exact: true };
  return { id: param, exact: false };
}

/** Alamat baris sub-kategori di rincian `rootId`; baris "(umum)" ber-id sama dengan induknya */
export function subCategoryParam(rootId: string, childId: string): string {
  return childId === rootId ? OWN + childId : childId;
}

/** Baris sub-kategori bisa dibuka? `children` = semua baris di kartu `SUB-KATEGORI`, termasuk "(umum)" */
export function canOpenSub(rootId: string, childId: string, children: { id: string }[]) {
  const isRoot = rootId === childId;
  const isNoChild = children.length === 1;
  return !(isRoot && isNoChild);
}
