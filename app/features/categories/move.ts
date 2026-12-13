// Memindahkan kategori ke induk lain dengan aturan 2 level: kategori utama yang
// punya sub ikut membawa seluruh subnya (termasuk yang diarsipkan) ke induk baru.

export interface MoveItem {
  id: string;
  parent_id: string | null;
}

export interface MovePlan {
  /** Urutan update: sub yang terbawa dulu, baru kategorinya (trigger DB menolak kategori ber-sub dijadikan sub) */
  steps: { ids: string[]; parentId: string | null }[];
  /** Nilai parent_id lama per id, untuk Urungkan */
  before: Map<string, string | null>;
  /** Jumlah kategori yang dipilih dan benar-benar dipindah */
  moved: number;
  /** Jumlah sub yang ikut terbawa */
  carried: number;
}

export function planMove(all: MoveItem[], ids: string[], parentId: string | null): MovePlan {
  const picked = new Set(ids);
  const before = new Map<string, string | null>();
  const carriedIds: string[] = [];
  const ownIds: string[] = [];

  for (const c of all) {
    if (!picked.has(c.id) || c.id === parentId || c.parent_id === parentId) continue;
    ownIds.push(c.id);
    before.set(c.id, c.parent_id);
  }
  if (parentId) {
    const owners = new Set(ownIds);
    for (const c of all) {
      if (c.parent_id && owners.has(c.parent_id) && c.id !== parentId) {
        carriedIds.push(c.id);
        before.set(c.id, c.parent_id);
      }
    }
  }
  // Sub yang ikut dipilih bersama induknya cukup terbawa di langkah pertama
  const carriedSet = new Set(carriedIds);
  const mainIds = ownIds.filter((id) => !carriedSet.has(id));
  const steps = [
    { ids: carriedIds, parentId },
    { ids: mainIds, parentId },
  ].filter((s) => s.ids.length);
  const pickedCarried = carriedIds.filter((id) => picked.has(id)).length;
  return {
    steps,
    before,
    moved: ownIds.length,
    carried: carriedIds.length - pickedCarried,
  };
}

/** Langkah Urungkan: kembalikan kategori utama dulu, baru sub ke induk lamanya */
export function planUndo(before: Map<string, string | null>) {
  const groups = new Map<string | null, string[]>();
  for (const [id, p] of before) groups.set(p, [...(groups.get(p) ?? []), id]);
  return [...groups]
    .sort(([a], [b]) => (a === null ? -1 : b === null ? 1 : 0))
    .map(([parentId, ids]) => ({ ids, parentId }));
}
