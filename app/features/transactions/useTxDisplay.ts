import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useBookMembers } from '@/features/books/useBookAdmin';
import { useCategories } from '@/features/categories/useCategories';
import { categoryMark } from '@/features/categories/mark';
import { formatPlain, formatRupiah } from '@/lib/format';
import { formatTime } from '@/lib/time';
import type { Transaction } from './api';
import { netAmount } from './effects';

const SIGN = { income: '+', expense: '−', transfer: '' } as const;

/** Data tampilan satu transaksi (judul, sub, nominal bertanda); dasar rowView */
export function useTxDisplay() {
  const categories = useCategories();
  const accounts = useAccounts();
  const { bookId } = useActiveBook();
  const members = useBookMembers(bookId);
  // Buku bersama: nama pencatat untuk transaksi yang dicatat anggota lain
  const otherNames = computed(() => {
    const list = members.data.value ?? [];
    if (list.length < 2) return new Map<string, string>();
    return new Map(list.filter((m) => !m.is_me).map((m) => [m.user_id, m.display_name]));
  });

  function rowProps(t: Transaction, perspectiveAccountId?: string) {
    const name = t.is_adjustment
      ? 'Koreksi saldo'
      : t.type === 'transfer'
        ? 'Transfer'
        : categories.label(t.category_id) || 'Tanpa kategori';

    // Kaitan reimburse/utang: nominal bersih + nominal asli dicoret, konsisten di
    // semua daftar (Transaksi, Statistik, budget, rincian akun).
    const linked = t.type !== 'transfer' && !t.is_adjustment ? (t.linked ?? []) : [];
    const net = linked.length ? netAmount(t) : t.amount;
    const linkNote = !linked.length
      ? ''
      : t.type === 'expense'
        ? net > 0
          ? 'sebagian diganti'
          : 'diganti'
        : `mengganti ${linked.map((l) => l.note || 'pengeluaran').join(', ')}`;

    const subtitle =
      t.type === 'transfer'
        ? `${accounts.name(t.account_id)} → ${accounts.name(t.to_account_id)}` +
          (t.fee ? ` · biaya ${formatRupiah(t.fee)}` : '')
        : t.type === 'income' && linkNote
          ? `${linkNote} · ${accounts.name(t.account_id)}`
          : `${name} · ${accounts.name(t.account_id)}`;

    // Di detail akun, transfer dilihat dari sisi akun itu: keluar atau masuk
    let kind: 'income' | 'expense' | 'transfer' = t.is_adjustment ? 'transfer' : t.type;
    let sign: string = SIGN[t.type];
    if (perspectiveAccountId && t.type === 'transfer') {
      const out = t.account_id === perspectiveAccountId;
      kind = out ? 'expense' : 'income';
      sign = out ? '−' : '+';
    }

    return {
      title: t.note || name,
      subtitle,
      amount: sign + formatPlain(net),
      was: linked.length ? formatPlain(t.amount) : undefined,
      kind,
      meta: [
        formatTime(t.occurred_at),
        t.type === 'expense' ? linkNote : '',
        t.created_by ? otherNames.value.get(t.created_by) : '',
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }

  /**
   * Isi TxRow: tanda kategori, catatan, kategori (induk + sub),
   * akun, nominal tanpa "Rp" (hanya pemasukan yang bertanda "+").
   * Transfer: "Transfer", akun asal → tujuan.
   */
  function rowView(t: Transaction, perspectiveAccountId?: string) {
    const base = rowProps(t, perspectiveAccountId);
    const c = t.category_id ? categories.byId.value.get(t.category_id) : undefined;
    const parent = c?.parent_id ? categories.byId.value.get(c.parent_id) : undefined;
    const cat = t.is_adjustment
      ? 'Koreksi'
      : t.type === 'transfer'
        ? 'Transfer'
        : categories.label(parent?.id ?? c?.id) || 'Tanpa kategori';
    const acct =
      t.type === 'transfer'
        ? `${accounts.name(t.account_id)} → ${accounts.name(t.to_account_id)}`
        : accounts.name(t.account_id);
    const tone: 'inc' | 'exp' | 'trf' =
      base.kind === 'income' ? 'inc' : base.kind === 'expense' ? 'exp' : 'trf';
    return {
      cat,
      sub: parent ? categories.label(c?.id) : '',
      title: base.title,
      desc: t.description,
      acct: [acct, base.meta.split(' · ').slice(1).join(' · ')].filter(Boolean).join(' · '),
      amount: base.amount.replace(/^−/, ''),
      was: base.was,
      tone,
      mark: t.is_adjustment ? categoryMark(undefined) : categories.mark(t.category_id),
      transfer: t.type === 'transfer' && !t.is_adjustment,
    };
  }

  return { rowProps, rowView };
}
