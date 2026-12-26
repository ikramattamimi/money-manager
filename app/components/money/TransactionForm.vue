<script setup lang="ts">
import {
  ArrowLeftRight,
  ArrowUpDown,
  Camera,
  Check,
  FileText,
  Minus,
  Plus,
  Repeat,
  Star,
  Zap,
} from '@lucide/vue';
import HatBrim from '@/components/base/HatBrim.vue';
import CatMark from '@/components/data/CatMark.vue';
import Dock from '@/components/ios/Dock.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import IosSwitch from '@/components/ios/IosSwitch.vue';
import ChoiceGrid from '@/components/money/ChoiceGrid.vue';
import DatePanel from '@/components/money/DatePanel.vue';
import Keypad from '@/components/money/Keypad.vue';
import LinkSection from '@/components/money/LinkSection.vue';
import TxFormActions from '@/components/money/TxFormActions.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { budgetAfter, coinLeft } from '@/features/budgets/after';
import { slotOn } from '@/features/budgets/period';
import { useBudgetStatus } from '@/features/budgets/useBudgets';
import { useCategories } from '@/features/categories/useCategories';
import { parseQuick } from '@/features/quick-add/parser';
import type { Draft, DraftLink } from '@/features/quick-add/types';
import { useNoteHistory } from '@/features/quick-add/useNoteHistory';
import { useQuickLists } from '@/features/quick-add/useQuickLists';
import { useSuggest } from '@/features/quick-add/useSuggest';
import { installmentPlan } from '@/features/recurring/installment';
import {
  INSTALLMENT_MONTHS,
  REPEAT_OPTIONS,
  repeatRule,
  type RepeatOption,
} from '@/features/recurring/repeat';
import {
  FREQUENCY_LABEL,
  useRecurringMutations,
  useRecurringRules,
} from '@/features/recurring/useRecurring';
import { todayWib } from '@/features/stats/period';
import { useTemplateMutations } from '@/features/templates/useTemplates';
import type { Transaction, TxInput, TxType } from '@/features/transactions/api';
import { balanceAfter } from '@/features/transactions/balance';
import {
  evaluate,
  expressionLabel,
  fromAmount,
  hasOperator,
  keyFromKeyboard,
  press as pressKey,
  type CalcKey,
} from '@/features/transactions/calculator';
import { dayParts, shortDate } from '@/features/transactions/grouping';
import { useLastChoice } from '@/features/transactions/useLastChoice';
import { usePickerItems } from '@/features/transactions/usePickerItems';
import { useTransactionMutations } from '@/features/transactions/useTransactions';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatPlain, formatShort } from '@/lib/format';
import { fromLocalInput, MONTHS_LONG, toLocalInput } from '@/lib/time';
import { uuid } from '@/lib/uuid';

// Form catat/ubah transaksi. Atas: Batal, jenis, bintang; nominal besar dengan
// topi yang koinnya = sisa budget kategori sesudah transaksi ini; lalu baris
// label kiri dan nilai kanan. Bawah (HP, iPad tegak) atau kanan (>= 1024px):
// panel berisi papan angka berkalkulator, grid kategori/akun, atau kalender.
// Alur otomatis Nominal → Kategori → Akun → Catatan. Papan angka juga bisa
// diketik dari keyboard fisik.
const props = withDefaults(
  defineProps<{
    transaction: Transaction | null;
    draft: Draft | null;
    titleId: string;
    /**
     * `page` halaman HP, panel menempel di bawah layar · `portrait` lembar iPad
     * tegak, panel selalu ada di bawah · `split` dialog dua kolom, panel di kanan
     */
    layout?: 'page' | 'portrait' | 'split';
  }>(),
  { layout: 'page' },
);
const emit = defineEmits<{ close: [] }>();

const { bookId, canEdit, monthStartDay } = useActiveBook();
const { active: accounts, byId: accountById } = useAccounts();
const typing = useKeyboardOpen();
const categories = useCategories();
const mutations = useTransactionMutations();
const last = useLastChoice();
const toast = useToast();
const editor = useTxEditor();

const editing = computed(() => !!props.transaction);
const isAdjustment = computed(() => !!props.transaction?.is_adjustment);
const actionMode = computed(() => (isAdjustment.value ? 'adjust' : editing.value ? 'edit' : 'new'));

const form = reactive({
  type: 'expense' as TxType,
  date: '',
  time: '',
  accountId: '',
  toAccountId: '',
  categoryId: '',
  note: '',
  description: '',
});
/** Nominal dan biaya transfer sebagai token kalkulator */
const tokens = ref<string[]>([]);
const feeTokens = ref<string[]>([]);
const feeOn = ref(false);
const amount = computed(() => evaluate(tokens.value));
const fee = computed(() => (feeOn.value ? evaluate(feeTokens.value) : 0));

// Kaitan reimburse/utang (fase 10 T6): pemasukan → pengeluaran yang digantinya
const links = ref<DraftLink[]>([]);
const linkError = ref('');
const linkPayload = (list: { expenseId: string; amount: number }[]) =>
  JSON.stringify(list.map((l) => ({ expenseId: l.expenseId, amount: l.amount })));
let initialLinks = '[]';

// Waktu asli (dengan detik) dipakai kalau tanggal/jam tidak diubah, supaya
// urutan transaksi di menit yang sama tidak bergeser
let original = { input: '', iso: '' };
const localInput = () => `${form.date}T${form.time}`;
function setOccurred(value: string | Date) {
  const local = toLocalInput(value);
  form.date = local.slice(0, 10);
  form.time = local.slice(11, 16);
}

const touched = reactive({ account: false, category: false });

type Panel = 'keypad' | 'fee' | 'category' | 'account' | 'to' | 'date';
/** Yang sedang diisi; null = tidak ada (HP: panel tertutup, lainnya: papan angka siap dipakai) */
const panel = ref<Panel | null>(null);
const repeat = ref<RepeatOption>('none');
const installment = ref<number | null>(null);

function load() {
  const tx = props.transaction;
  if (tx) {
    Object.assign(form, {
      type: tx.type,
      accountId: tx.account_id,
      toAccountId: tx.to_account_id ?? '',
      categoryId: tx.category_id ?? '',
      note: tx.note,
      description: tx.description,
    });
    setOccurred(tx.occurred_at);
    tokens.value = fromAmount(tx.amount);
    feeTokens.value = fromAmount(tx.fee);
    feeOn.value = tx.fee > 0;
    original = { input: localInput(), iso: tx.occurred_at };
    links.value =
      tx.type === 'income'
        ? (tx.linked ?? []).map((l) => ({
            expenseId: l.id,
            note: l.note || 'Pengeluaran',
            occurredAt: l.occurredAt,
            amount: l.amount,
            max: null,
          }))
        : [];
    initialLinks = linkPayload(links.value);
    panel.value = null;
  } else {
    const d = props.draft;
    const type = d?.type ?? 'expense';
    const remembered = last.get(type);
    const occurred = d?.occurredAt ? new Date(d.occurredAt) : new Date();
    Object.assign(form, {
      type,
      accountId: d?.accountId ?? remembered.accountId ?? accounts.value[0]?.id ?? '',
      toAccountId: d?.toAccountId ?? remembered.toAccountId ?? '',
      categoryId: d?.categoryId ?? (d ? '' : (remembered.categoryId ?? '')),
      // Salinan (ada keterangan/biaya) dipakai apa adanya; draft lain dikapitalkan
      note: d?.note
        ? d.description !== undefined
          ? d.note
          : d.note[0]!.toUpperCase() + d.note.slice(1)
        : '',
      description: d?.description ?? '',
    });
    setOccurred(occurred);
    tokens.value = fromAmount(d?.amount ?? 0);
    feeTokens.value = fromAmount(d?.fee ?? 0);
    feeOn.value = (d?.fee ?? 0) > 0;
    // Salinan: isian sudah final, saran riwayat tidak boleh menimpa
    touched.category = touched.account = d?.description !== undefined;
    original = { input: localInput(), iso: occurred.toISOString() };
    links.value = d?.links ? d.links.map((l) => ({ ...l })) : [];
    initialLinks = '[]';
    // Mulai dari langkah pertama yang belum terisi
    panel.value = !amount.value ? 'keypad' : null;
  }
  repeat.value = 'none';
  installment.value = null;
  linkError.value = '';
}
watch(() => [props.transaction, props.draft], load, { immediate: true });

// Ganti jenis: kategori lama mungkin tidak cocok lagi
watch(
  () => form.type,
  (type, previous) => {
    if (!previous || type === previous) return;
    const current = categories.byId.value.get(form.categoryId);
    if (current && current.kind !== type) form.categoryId = '';
    if (!form.categoryId && type !== 'transfer') form.categoryId = last.get(type).categoryId ?? '';
    if (type !== 'expense') installment.value = null;
    if (panel.value === 'category' && type === 'transfer') panel.value = 'account';
  },
);

const TYPES = [
  { value: 'expense', label: 'Pengeluaran', icon: Minus },
  { value: 'income', label: 'Pemasukan', icon: Plus },
  { value: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
] as const;

// ---------- pilihan kategori & akun ----------
const archivedAccounts = computed(() => {
  const tx = props.transaction;
  const ids = new Set([tx?.account_id, tx?.to_account_id]);
  return [...ids].flatMap((id) => {
    const a = id ? accountById.value.get(id) : undefined;
    return a?.archived ? [a] : [];
  });
});
const archivedCategory = computed(() => {
  const c = categories.byId.value.get(props.transaction?.category_id ?? '');
  return c?.archived && c.kind === form.type ? c : null;
});
const pickerItems = usePickerItems();
const categoryItems = computed(() =>
  form.type === 'transfer' ? [] : pickerItems.categoryItems(form.type, archivedCategory.value),
);
const accountItems = (exclude?: string) =>
  pickerItems.accountItems(exclude, archivedAccounts.value);

const noteInput = ref<HTMLInputElement>();

/** Urutan langkah seperti Realbyte */
const steps = computed<Panel[]>(() =>
  form.type === 'transfer' ? ['keypad', 'account', 'to'] : ['keypad', 'category', 'account'],
);

/** Lanjut ke langkah berikutnya yang dibutuhkan; habis = fokus ke Catatan */
function advance(from: Panel) {
  const order = steps.value;
  const next = order[order.indexOf(from) + 1];
  if (next) {
    panel.value = next;
    return;
  }
  panel.value = null;
  // Fokus langsung di dalam ketukan supaya keyboard iOS ikut muncul
  if (!editing.value) noteInput.value?.focus();
}

function choose(id: string) {
  if (panel.value === 'category') {
    form.categoryId = id;
    touched.category = true;
    advance('category');
  } else if (panel.value === 'account') {
    form.accountId = id;
    touched.account = true;
    if (form.toAccountId === id) form.toAccountId = '';
    advance('account');
  } else if (panel.value === 'to') {
    form.toAccountId = id;
    advance('to');
  }
}

function openPanel(which: Panel) {
  (document.activeElement as HTMLElement | null)?.blur();
  panel.value = panel.value === which ? null : which;
}

// ---------- papan angka ----------
// Membuka lagi papan angka saat nominal sudah terisi = nominal "terpilih":
// angka pertama yang ditekan menggantinya (tidak perlu C dulu); operator,
// hapus, dan = tetap melanjutkan nominal yang ada.
const amountSelected = ref(false);
watch(
  panel,
  (p) => {
    amountSelected.value =
      (p === 'keypad' && tokens.value.length > 0) || (p === 'fee' && feeTokens.value.length > 0);
  },
  // Langsung, supaya tombol yang membuka panel ikut memakai nilai ini
  { flush: 'sync' },
);
// Baris yang sedang diisi selalu terlihat di atas panel
const formEl = ref<HTMLElement>();
watch(panel, async (p) => {
  if (!p) return;
  await nextTick();
  formEl.value?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
});
function onKey(key: CalcKey) {
  // iPad dan desktop: papan angka selalu terlihat, menekannya = mengisi nominal
  if (!panel.value) panel.value = 'keypad';
  const target = panel.value === 'fee' ? feeTokens : tokens;
  const replace = amountSelected.value && /^\d+$/.test(key);
  amountSelected.value = false;
  if (replace) {
    target.value = pressKey([], key);
    return;
  }
  if (key === '=' && !hasOperator(target.value)) {
    if (panel.value === 'fee') panel.value = null;
    else if (amount.value > 0) advance('keypad');
    return;
  }
  target.value = pressKey(target.value, key);
}
// Keyboard fisik (iPad/desktop) saat papan angka terbuka
function onKeydown(event: KeyboardEvent) {
  if (panel.value !== 'keypad' && panel.value !== 'fee') return;
  if ((event.target as HTMLElement).closest('input, textarea, select')) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key === 'Enter' ? '=' : keyFromKeyboard(event.key);
  if (!key) return;
  event.preventDefault();
  onKey(key);
}
onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

const expr = computed(() => expressionLabel(tokens.value));

// ---------- ketik cepat ----------
// Kolom "kopi 25rb gopay" di bawah bar atas: teks diurai langsung ke baris,
// Enter menyimpan. Disembunyikan secara bawaan; ⚡ di bar atas atau pintasan
// (menu tahan +, N, Shortcut iOS /add?text=…) memunculkannya. Pilihan
// tampil/sembunyi diingat per perangkat.
const quickLists = useQuickLists();
const quickText = ref('');
const prefill = useState('tx:prefill', () => '');
/** Permintaan sekali pakai: form berikutnya dibuka dengan Ketik cepat terfokus */
const quickRequest = useState('tx:quick', () => false);
const QUICK_KEY = 'mm:quick';
const quickOpen = ref(false);
const quickInput = ref<HTMLInputElement>();
try {
  if (import.meta.client) quickOpen.value = localStorage.getItem(QUICK_KEY) === '1';
} catch {
  /* penyimpanan tidak tersedia: tetap tersembunyi */
}
watch(quickOpen, (open) => {
  try {
    localStorage.setItem(QUICK_KEY, open ? '1' : '0');
  } catch {
    /* abaikan */
  }
});
function openQuick(text = '') {
  if (editing.value) return;
  quickOpen.value = true;
  // Keyboard sistem yang dipakai: tutup panel supaya tidak bertumpuk
  panel.value = null;
  if (text.trim()) applyQuick(text.trim(), true);
  nextTick(() => quickInput.value?.focus());
}
function toggleQuick() {
  if (quickOpen.value) {
    quickOpen.value = false;
    quickText.value = '';
  } else openQuick();
}
function onQuickInput(value: string) {
  quickText.value = value;
  if (value.trim()) applyQuick(value, true);
}
function submitQuick() {
  if (canSave.value) save();
}
function applyQuick(value: string, typing = false) {
  quickText.value = value;
  const p = parseQuick(value, {
    accounts: quickLists.accounts.value,
    categories: quickLists.categories.value,
  });
  if (p.type) form.type = p.type;
  tokens.value = fromAmount(p.amount);
  form.note = p.note ? p.note[0]!.toUpperCase() + p.note.slice(1) : '';
  if (p.accountId) form.accountId = p.accountId;
  if (p.toAccountId) form.toAccountId = p.toAccountId;
  if (p.categoryId) {
    form.categoryId = p.categoryId;
    touched.category = true;
  }
  if (p.occurredAt) {
    setOccurred(p.occurredAt);
    original = { input: localInput(), iso: p.occurredAt };
  }
  // Saat mengetik, panel tertutup supaya keyboard dan baris terlihat
  panel.value = typing || p.amount ? null : 'keypad';
}
if (!props.transaction && (prefill.value || quickRequest.value)) {
  const text = prefill.value;
  prefill.value = '';
  quickRequest.value = false;
  onMounted(() => openQuick(text));
}
watch([quickLists.accounts, quickLists.categories], () => {
  if (quickText.value && !touched.account && !touched.category) applyQuick(quickText.value);
});

// Saran dari riwayat buku: catatan yang diketik mengisi kategori yang belum
// dipilih sendiri (pengaturan "Isi otomatis catatan" di mockup). Akun hanya
// diisi kalau masih kosong: akun bawaan (terakhir dipakai) dianggap pilihan
// pengguna, jadi tidak boleh pindah sendiri saat mengetik Catatan.
const suggestNote = computed(() => (editing.value ? '' : form.note));
const suggestion = useSuggest(suggestNote);
watch(suggestion, (s) => {
  if (!s || editing.value) return;
  const category = s.category_id ? categories.byId.value.get(s.category_id) : undefined;
  if (category && category.kind === form.type && !touched.category) form.categoryId = category.id;
  if (s.account_id && !touched.account && !form.accountId) form.accountId = s.account_id;
});
// Catatan yang pernah dipakai, ditampilkan sambil mengetik
const noteFocused = ref(false);
const noteHistory = useNoteHistory(
  computed(() => form.note),
  noteFocused,
);
/** Disembunyikan setelah memilih saran; muncul lagi hanya saat mengetik */
const noteDismissed = ref(false);
function pickNote(value: string) {
  form.note = value;
  noteDismissed.value = true;
  noteInput.value?.focus();
}
/** Pecah saran jadi potongan; potongan yang cocok dengan ketikan ditebalkan */
function noteParts(value: string) {
  const typed = form.note.trim();
  const at = typed ? value.toLowerCase().indexOf(typed.toLowerCase()) : -1;
  if (at < 0) return [{ text: value, match: false }];
  return [
    { text: value.slice(0, at), match: false },
    { text: value.slice(at, at + typed.length), match: true },
    { text: value.slice(at + typed.length), match: false },
  ].filter((p) => p.text);
}
const suggestedAmount = computed(() =>
  !editing.value && !amount.value && suggestion.value?.amount ? suggestion.value.amount : 0,
);

// ---------- tampilan baris ----------
const dateLabel = computed(() => {
  if (!form.date) return '';
  const p = dayParts(form.date);
  const year = form.date.slice(0, 4);
  return `${p.weekdayLong}, ${shortDate(form.date)}${year === todayWib().slice(0, 4) ? '' : ` ${year}`}`;
});
const category = computed(() => categories.byId.value.get(form.categoryId));
const parentName = computed(() => categories.label(category.value?.parent_id));
const accountName = (id: string) => accountById.value.get(id)?.name ?? '';

// ---------- sisa budget sesudah transaksi ini ----------
/** Budget bulanan di bulan transaksinya, bukan selalu bulan ini */
const slot = computed(() => slotOn('monthly', form.date || todayWib(), monthStartDay.value));
const budgets = useBudgetStatus(slot);
/** undefined = belum dimuat untuk bulan ini */
const budgetRows = computed(() =>
  budgets.query.data.value && !budgets.query.isPlaceholderData.value
    ? budgets.views.value.filter((v) => v.category_id)
    : undefined,
);
/** Bagian pengeluaran ini yang sudah diganti orang lain: tidak memakan budget */
const replaced = ref(
  props.transaction?.type === 'expense'
    ? (props.transaction.linked ?? []).reduce((s, l) => s + l.amount, 0)
    : 0,
);
/** Transaksi yang sedang diubah sudah ikut dihitung di budget bulan itu */
const counted = computed(() => {
  const tx = props.transaction;
  if (!tx?.category_id || tx.type !== 'expense' || tx.is_adjustment) return null;
  const day = toLocalInput(tx.occurred_at).slice(0, 10);
  if (slotOn('monthly', day, monthStartDay.value).start !== slot.value.start) return null;
  return { categoryId: tx.category_id, amount: tx.amount - replaced.value };
});
/** Yang memakan budget: cicilan hanya sebesar cicilan pertama */
const spending = computed(() => {
  const plan = installment.value
    ? installmentPlan(amount.value, installment.value, form.date, Number(form.date.slice(8)))
    : null;
  return Math.max(0, (plan?.amount ?? amount.value) - replaced.value);
});
const parentOf = (id: string) => categories.byId.value.get(id)?.parent_id;
const leftAfter = (categoryId: string) =>
  budgetAfter(
    budgetRows.value ?? [],
    { categoryId, amount: spending.value },
    parentOf,
    counted.value,
  );
const left = computed(() => (form.type === 'expense' ? leftAfter(form.categoryId) : null));
/** " di November" kalau budget yang dihitung bukan bulan berjalan */
const leftMonth = computed(() =>
  slot.value.start === slotOn('monthly', todayWib(), monthStartDay.value).start
    ? ''
    : ` di ${MONTHS_LONG[Number(slot.value.start.slice(5, 7)) - 1]}`,
);
/** Keterangan petak kategori: sisanya kalau transaksi ini dicatat di sana */
function categoryHint(id: string) {
  if (form.type !== 'expense' || !budgetRows.value?.length) return null;
  const after = leftAfter(id);
  if (!after) return { text: 'tanpa budget' };
  return after.remaining < 0
    ? { text: 'lewat', bad: true }
    : { text: `sisa ${formatShort(after.remaining)}` };
}

// ---------- saldo akun sesudah transfer ----------
function balanceLabel(id: string, word: string) {
  const account = accountById.value.get(id);
  if (!account) return '';
  const next = {
    type: form.type,
    amount: amount.value,
    fee: fee.value,
    account_id: form.accountId,
    to_account_id: form.toAccountId || null,
  };
  return `${word} ${formatPlain(balanceAfter(account.balance, id, next, props.transaction))}`;
}

// ---------- kepala: nominal besar dan topi ----------
const headEl = ref<HTMLElement>();
const headWidth = useElementWidth(headEl);
/**
 * Topi hanya untuk pengeluaran di buku yang punya budget kategori. Tempatnya
 * tetap disediakan walau kategori terpilih tanpa budget, supaya baris di
 * bawahnya tidak naik-turun saat memilih kategori.
 */
const headKind = computed(() => {
  if (form.type === 'transfer') return 'transfer';
  if (form.type === 'income' || isAdjustment.value || budgetRows.value?.length === 0)
    return 'plain';
  return 'hat';
});
const HEAD = {
  page: { x: 18, top: 10, max: 60, note: 114, hat: 158, right: 64, y: 78, size: 74, brim: 11 },
  portrait: {
    x: 30,
    top: 12,
    max: 76,
    note: 158,
    hat: 214,
    right: 104,
    y: 112,
    size: 96,
    brim: 13,
  },
  split: { x: 22, top: 8, max: 64, note: 132, hat: 178, right: 74, y: 92, size: 80, brim: 11 },
} as const;
const headSpec = computed(() => HEAD[props.layout]);
const amountText = computed(() => formatPlain(amount.value));
/** Perkiraan lebar satu karakter nominal (angka tebal dan titik), dalam em */
const CHAR = 0.51;
const amountSize = computed(() => {
  const s = headSpec.value;
  // Berhenti sebelum mahkota topi; tanpa topi boleh sampai tepi kanan
  const room =
    headWidth.value - s.x - (left.value ? s.right + s.size * 0.62 : s.x) - (panel.value ? 6 : 0);
  return Math.floor(Math.min(s.max, room / (amountText.value.length * CHAR)));
});
/** Garis bawah nominal: tempat hitungan, saran, atau sisa budget */
const noteTop = computed(() => {
  const s = headSpec.value;
  const under = s.top + s.max * 1.1;
  return headKind.value === 'hat' ? s.note : under + (headKind.value === 'plain' ? 4 : -7);
});
const headHeight = computed(() => {
  const s = headSpec.value;
  const under = s.top + s.max * 1.1;
  return headKind.value === 'hat' ? s.hat : under + (headKind.value === 'plain' ? 38 : 10);
});

const canSave = computed(
  () =>
    canEdit.value &&
    amount.value > 0 &&
    !!form.accountId &&
    (form.type !== 'transfer' || (!!form.toAccountId && form.toAccountId !== form.accountId)) &&
    !!form.date,
);

// ---------- ulangi & cicilan ----------
const repeatOpen = ref(false);
// Transaksi yang dicatat otomatis dari aturan rutin: tombol Ulangi ditandai
const rules = useRecurringRules();
const sourceRule = computed(() => {
  const id = props.transaction?.recurring_rule_id;
  return id ? (rules.data.value?.find((r) => r.id === id) ?? null) : null;
});
const fromRule = computed(() => !!props.transaction?.recurring_rule_id);
const sourceRuleLabel = computed(() => {
  const r = sourceRule.value;
  if (!r) return 'Transaksi rutin';
  const f = FREQUENCY_LABEL[r.frequency];
  return r.interval > 1 ? `Setiap ${r.interval} ${f.unit}` : f.one;
});
const installmentOpen = ref(false);
const repeatShort = computed(() =>
  installment.value
    ? `${installment.value}×`
    : (REPEAT_OPTIONS.find((o) => o.value === repeat.value)?.short ?? ''),
);
const repeatLabel = computed(() =>
  installment.value
    ? `Cicilan ${installment.value} bulan`
    : (REPEAT_OPTIONS.find((o) => o.value === repeat.value)?.label ?? 'Tidak'),
);
function pickRepeat(option: RepeatOption) {
  repeat.value = option;
  installment.value = null;
  repeatOpen.value = false;
}
function openInstallment() {
  repeatOpen.value = false;
  installmentOpen.value = true;
}
const installmentRows = computed(() =>
  INSTALLMENT_MONTHS.map((months) => {
    const plan = installmentPlan(amount.value, months, form.date, Number(form.date.slice(8)));
    return { months, plan };
  }),
);
function pickInstallment(months: number | null) {
  installment.value = months;
  if (months) repeat.value = 'none';
  installmentOpen.value = false;
}

// ---------- simpan ----------
function payload(): Omit<TxInput, 'id' | 'book_id'> {
  const transfer = form.type === 'transfer';
  const input = localInput();
  return {
    type: form.type,
    amount: amount.value,
    occurred_at: input === original.input ? original.iso : fromLocalInput(input),
    account_id: form.accountId,
    to_account_id: transfer ? form.toAccountId : null,
    fee: transfer ? fee.value : 0,
    category_id: transfer ? null : form.categoryId || null,
    note: form.note.trim(),
    description: form.description.trim(),
  };
}

function validateLinks() {
  linkError.value = '';
  if (form.type !== 'income' || !links.value.length) return true;
  const total = links.value.reduce((s, l) => s + l.amount, 0);
  if (links.value.some((l) => l.amount <= 0)) linkError.value = 'Isi nominal tiap kaitan.';
  else if (links.value.some((l) => l.max !== null && l.amount > l.max))
    linkError.value = 'Nominal kaitan melebihi sisa pengeluarannya.';
  else if (total > amount.value) linkError.value = 'Total kaitan melebihi nominal pemasukan.';
  return !linkError.value;
}

const recurring = useRecurringMutations();
/** Aturan berulang/cicilan untuk transaksi baru; transaksi sekarang = kejadian pertama */
function saveRepeat(data: Omit<TxInput, 'id' | 'book_id'>): { amount: number; label: string } {
  const name = (data.note || categories.label(data.category_id) || 'Transaksi').slice(0, 60);
  const base = {
    book_id: bookId.value!,
    type: data.type,
    account_id: data.account_id,
    to_account_id: data.to_account_id,
    fee: data.fee ?? 0,
    category_id: data.category_id,
    note: data.note,
    description: data.description ?? '',
    auto_post: true,
    active: true,
  };
  if (installment.value) {
    const day = Number(form.date.slice(8));
    const plan = installmentPlan(data.amount, installment.value, form.date, day);
    if (!plan) return { amount: data.amount, label: '' };
    const first = repeatRule('monthly', form.date)!;
    recurring.create.mutate({
      ...base,
      name: `${name} (cicilan)`,
      amount: plan.amount,
      frequency: 'monthly',
      interval: 1,
      day_of_month: day,
      start_on: first.start_on,
      next_run_on: first.start_on,
      end_on: plan.endOn,
    });
    return { amount: plan.amount, label: ` · cicilan ${installment.value}×` };
  }
  const rule = repeatRule(repeat.value, form.date);
  if (!rule) return { amount: data.amount, label: '' };
  recurring.create.mutate({
    ...base,
    name,
    amount: data.amount,
    ...rule,
    next_run_on: rule.start_on,
  });
  return { amount: data.amount, label: ` · ${repeatLabel.value.toLowerCase()}` };
}

function save(again = false) {
  if (!canSave.value || !bookId.value || !validateLinks()) return;
  const data = payload();
  last.remember(form.type, {
    accountId: form.accountId,
    toAccountId: form.toAccountId || null,
    categoryId: form.categoryId || null,
  });
  const nextLinks = form.type === 'income' ? links.value : [];
  const linksChanged = linkPayload(nextLinks) !== initialLinks;

  if (props.transaction) {
    const before = props.transaction;
    const update = () => mutations.update.mutateAsync({ before, patch: data });
    const relink = () =>
      linksChanged ? mutations.saveLinks(before.id, nextLinks) : Promise.resolve();
    // Nominal turun atau jenis berubah: kaitan disesuaikan dulu supaya database tidak menolak
    const linksFirst = data.amount < before.amount || data.type !== before.type;
    (linksFirst ? relink().then(update) : update().then(relink)).catch(() => {
      // Pesan galat sudah ditampilkan lewat toast
    });
    if (repeat.value !== 'none') saveRepeat(data);
    toast.show('Perubahan disimpan');
    emit('close');
    return;
  }

  // Cicilan: transaksi pertama sebesar cicilan per bulan
  const repeated = saveRepeat(data);
  const input: TxInput = {
    ...data,
    amount: repeated.amount,
    id: uuid(),
    book_id: bookId.value,
    source: 'manual',
  };
  if (nextLinks.length)
    mutations.create
      .mutateAsync(input)
      .then(() => mutations.saveLinks(input.id!, nextLinks))
      .catch(() => {
        // Pesan galat sudah ditampilkan lewat toast
      });
  else mutations.create.mutate(input);
  toast.show(`Tersimpan di ${shortDate(form.date)}${repeated.label}`, () =>
    mutations.remove.mutate({ ...input, fee: input.fee ?? 0 } as Transaction),
  );
  if (again) {
    // Catat lagi: tanggal, jam, jenis, dan akun tetap; mulai dari nominal
    tokens.value = [];
    feeTokens.value = [];
    feeOn.value = false;
    form.note = '';
    form.description = '';
    links.value = [];
    repeat.value = 'none';
    installment.value = null;
    touched.category = false;
    quickText.value = '';
    panel.value = 'keypad';
  } else {
    emit('close');
  }
}

// ---------- aksi lain ----------
/** Pengeluaran ini diganti: buka form pemasukan baru yang sudah terkait */
function recordReimbursement(remaining: number) {
  const tx = props.transaction;
  if (!tx) return;
  const note = tx.note || categories.label(tx.category_id) || 'pengeluaran';
  editor.create({
    type: 'income',
    amount: remaining,
    accountId: tx.account_id,
    toAccountId: null,
    categoryId: null,
    note: `Ganti ${note}`,
    occurredAt: null,
    links: [
      { expenseId: tx.id, note, occurredAt: tx.occurred_at, amount: remaining, max: remaining },
    ],
  });
}

function remove() {
  if (!props.transaction) return;
  mutations.removeWithUndo(props.transaction, props.transaction.note || 'Transaksi');
  emit('close');
}

/** Salin (mockup form-copy): transaksi baru dengan isian sama, tanggal hari ini atau asli */
const copyOpen = ref(false);
function copy(sameDate: boolean) {
  copyOpen.value = false;
  const data = payload();
  editor.create({
    type: data.type,
    amount: data.amount,
    accountId: data.account_id,
    toAccountId: data.to_account_id ?? null,
    categoryId: data.category_id ?? null,
    note: data.note ?? '',
    description: data.description ?? '',
    fee: data.fee ?? 0,
    occurredAt: sameDate ? (data.occurred_at ?? null) : null,
  });
}

/** Bintang di bar atas: simpan isian sekarang sebagai bookmark (tabel templates) */
const templateMutations = useTemplateMutations();
const starred = ref(false);
function saveAsBookmark() {
  if (!bookId.value || starred.value) return;
  const data = payload();
  const name = (data.note || categories.label(data.category_id) || 'Transaksi').slice(0, 60);
  starred.value = true;
  templateMutations.create.mutate(
    {
      book_id: bookId.value,
      name,
      type: data.type,
      amount: data.amount > 0 ? data.amount : null,
      account_id: data.account_id || null,
      to_account_id: data.to_account_id,
      category_id: data.category_id,
      note: data.note,
      description: data.description,
    },
    {
      onSuccess: () => toast.show(`Bookmark ${name} dibuat`),
      onError: () => (starred.value = false),
    },
  );
}

/** HP: atur kategori dulu, isian yang sudah diketik menunggu saat kembali */
function manageCategories() {
  const data = payload();
  editor.draft.value = {
    type: data.type,
    amount: data.amount,
    accountId: data.account_id || null,
    toAccountId: data.to_account_id ?? null,
    categoryId: data.category_id ?? null,
    note: data.note ?? '',
    description: data.description ?? '',
    fee: data.fee ?? 0,
    occurredAt: data.occurred_at ?? null,
    links: links.value.map((l) => ({ ...l })),
  };
  navigateTo('/settings/categories');
}

/** Impor struk atau mutasi: pindah ke halaman impor */
function importFrom(source: 'photo' | 'bank') {
  emit('close');
  navigateTo(`/settings/import/${source}`);
}

function swapAccounts() {
  if (!form.toAccountId) return;
  [form.accountId, form.toAccountId] = [form.toAccountId, form.accountId];
}

const PANEL_TITLE: Record<Panel, string> = {
  keypad: 'Nominal',
  fee: 'Biaya transfer',
  category: 'Kategori',
  account: 'Akun',
  to: 'Ke akun',
  date: 'Tanggal',
};
/** Isi panel: iPad dan desktop selalu punya, bawaannya papan angka */
const shown = computed<Panel | null>(
  () => panel.value ?? (props.layout === 'page' ? null : 'keypad'),
);
const panelTitle = computed(() =>
  shown.value === 'account' && form.type === 'transfer'
    ? 'Dari akun'
    : shown.value
      ? PANEL_TITLE[shown.value]
      : '',
);
const isKeypad = computed(() => shown.value === 'keypad' || shown.value === 'fee');
/** Papan angka nominal di HP dan iPad tegak: tombol Simpan di atasnya, tanpa judul */
const bareDock = computed(() => shown.value === 'keypad' && props.layout !== 'split');
</script>

<template>
  <form
    ref="formEl"
    :class="[
      'tx-form flex flex-col bg-background',
      `is-${layout}`,
      editing && 'is-editing',
      layout !== 'page' && 'h-full min-h-0',
      layout === 'split' && !isAdjustment && 'grid! grid-cols-[minmax(0,1fr)_340px]',
    ]"
    novalidate
    :aria-labelledby="titleId"
    @submit.prevent="save()"
  >
    <div :class="['relative flex flex-1 flex-col', layout !== 'page' && 'min-h-0 overflow-hidden']">
      <!-- Bar atas: Batal, jenis, bintang -->
      <header
        :class="[
          'z-30 shrink-0',
          layout === 'page'
            ? 'sticky top-0 bg-background pt-[env(safe-area-inset-top,0px)]'
            : 'relative',
          layout === 'portrait' && 'pt-2.5',
          layout === 'split' && 'pt-2',
        ]"
      >
        <h1 :id="titleId" class="sr-only">
          {{ isAdjustment ? 'Koreksi saldo' : editing ? 'Ubah transaksi' : 'Transaksi baru' }}
        </h1>
        <div class="grid h-[50px] grid-cols-[72px_1fr_72px] items-center">
          <button
            type="button"
            class="h-11 pl-[18px] text-left text-bar font-medium active:opacity-50"
            @click="emit('close')"
          >
            Batal
          </button>
          <b v-if="isAdjustment" class="text-center text-[19px] font-bold">Koreksi saldo</b>
          <div
            v-else
            role="radiogroup"
            aria-label="Jenis transaksi"
            class="flex justify-self-center"
          >
            <button
              v-for="t in TYPES"
              :key="t.value"
              type="button"
              role="radio"
              :aria-checked="form.type === t.value"
              :aria-label="t.label"
              class="group grid h-11 place-items-center"
              @click="form.type = t.value"
            >
              <span
                :class="[
                  'flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full text-body font-bold group-active:scale-95',
                  form.type === t.value
                    ? 'bg-foreground pl-[11px] pr-[15px] text-background'
                    : 'px-[13px] text-muted-foreground',
                ]"
              >
                <component :is="t.icon" class="size-[18px]" stroke-width="2.6" aria-hidden="true" />
                <span v-if="form.type === t.value">{{ t.label }}</span>
              </span>
            </button>
          </div>
          <!-- Selama papan ketik HP menutupi tombol bawah, Simpan pindah ke sini -->
          <button
            v-if="typing && layout === 'page' && canEdit && !isAdjustment"
            type="submit"
            :disabled="!canSave"
            class="h-11 justify-self-end pr-[18px] text-bar font-bold active:opacity-50 disabled:opacity-30"
          >
            Simpan
          </button>
          <button
            v-else-if="!isAdjustment && canEdit"
            type="button"
            :aria-label="starred ? 'Sudah jadi bookmark' : 'Simpan sebagai bookmark'"
            :aria-pressed="starred"
            :disabled="!amount && !form.note"
            class="press-icon mr-1.5 grid size-11 place-items-center justify-self-end rounded-full disabled:opacity-30"
            @click="saveAsBookmark"
          >
            <Star
              class="size-[22px]"
              stroke-width="2.2"
              :fill="starred ? 'currentColor' : 'none'"
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      <!-- Ketik cepat, dan cara catat lain (struk, mutasi) selama masih kosong -->
      <div v-if="quickOpen && !editing && !isAdjustment" class="shrink-0 px-3.5 pb-1.5 pt-1">
        <div class="flex h-[46px] items-center rounded-full bg-fill pl-4">
          <Zap class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref="quickInput"
            :value="quickText"
            type="text"
            aria-label="Ketik cepat"
            autocomplete="off"
            enterkeyhint="done"
            maxlength="200"
            placeholder="kopi 25rb gopay"
            class="h-full min-w-0 flex-1 bg-transparent px-2 text-row font-medium outline-none placeholder:text-ter"
            @input="onQuickInput(($event.target as HTMLInputElement).value)"
            @focus="panel = null"
            @keydown.enter.prevent="submitQuick"
            @keydown.esc.prevent.stop="toggleQuick"
          />
          <template v-if="!quickText">
            <button
              type="button"
              class="flex h-11 items-center gap-1.5 px-2 text-body font-semibold active:opacity-50"
              @click="importFrom('photo')"
            >
              <Camera class="size-[18px]" aria-hidden="true" />Struk
            </button>
            <button
              type="button"
              aria-label="Mutasi bank"
              class="flex h-11 items-center gap-1.5 pl-2 pr-4 text-body font-semibold active:opacity-50"
              @click="importFrom('bank')"
            >
              <FileText class="size-[18px]" aria-hidden="true" />Mutasi
            </button>
          </template>
        </div>
      </div>

      <!-- Isi: nominal, baris isian, kaitan. HP: halaman yang digulir -->
      <div
        :class="
          layout === 'page'
            ? ['shrink-0', panel && 'pb-[400px]']
            : 'min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]'
        "
      >
        <div ref="headEl" class="relative" :style="{ height: `${headHeight}px` }">
          <HatBrim
            v-if="headKind === 'hat' && left"
            :width="headWidth"
            :height="headSpec.hat"
            :right="headSpec.right"
            :y="headSpec.y"
            :size="headSpec.size"
            :brim="headSpec.brim"
            :visible="coinLeft(left)"
            :class="layout === 'page' && 'overflow-visible!'"
          />
          <component
            :is="isAdjustment ? 'div' : 'button'"
            :type="isAdjustment ? undefined : 'button'"
            :aria-expanded="isAdjustment ? undefined : panel === 'keypad'"
            :class="[
              'tx-amount absolute flex items-center whitespace-nowrap font-extrabold leading-[1.1] tracking-[-0.025em]',
              panel === 'keypad' && 'is-on',
              !amount ? 'text-ter' : form.type === 'income' ? 'text-inc' : 'text-foreground',
            ]"
            :style="{
              left: `${headSpec.x}px`,
              top: `${headSpec.top}px`,
              height: `${headSpec.max * 1.1}px`,
              fontSize: `${amountSize}px`,
            }"
            @click="!isAdjustment && openPanel('keypad')"
          >
            <span class="sr-only">Nominal </span>
            <span :class="panel === 'keypad' && amountSelected && 'tx-selected'">{{
              amountText
            }}</span>
            <i v-if="panel === 'keypad'" class="tx-caret" aria-hidden="true" />
          </component>
          <div
            :class="[
              'absolute text-muted-foreground',
              layout === 'page' ? 'text-body' : layout === 'split' ? 'text-row' : 'text-bar',
            ]"
            :style="{
              left: `${headSpec.x + 2}px`,
              top: `${noteTop}px`,
              // Koin hanya memakan tempat selama budget masih bersisa
              right: `${left && left.remaining > 0 ? headSpec.right + headSpec.size / 2 + 8 : headSpec.x}px`,
            }"
          >
            <p v-if="expr" class="m-0 truncate">{{ expr }}</p>
            <button
              v-else-if="suggestedAmount"
              type="button"
              class="relative before:absolute before:-inset-x-2 before:-inset-y-3 active:opacity-50"
              @click="tokens = fromAmount(suggestedAmount)"
            >
              Biasanya {{ formatPlain(suggestedAmount) }},
              <b class="font-bold text-foreground">pakai</b>
            </button>
            <p v-else-if="left" class="m-0 flex">
              <span class="truncate">{{ categories.label(left.categoryId) }}</span>
              <span class="shrink-0"
                >&nbsp;{{ left.remaining < 0 ? 'lewat' : 'tinggal' }}
                <b :class="['font-bold', left.remaining < 0 ? 'text-bad' : 'text-foreground']">{{
                  formatPlain(Math.abs(left.remaining))
                }}</b
                >{{ leftMonth }}</span
              >
            </p>
          </div>
        </div>

        <p v-if="isAdjustment" class="mx-[var(--pad)] my-0 text-body text-muted-foreground">
          Transaksi ini dibuat oleh "Sesuaikan saldo" dan tidak dihitung di statistik. Untuk
          mengubah saldo lagi, pakai Sesuaikan saldo di halaman akun.
        </p>

        <template v-else>
          <!-- Transfer: dua akun disambung benang -->
          <div v-if="form.type === 'transfer'" class="relative h-[148px]">
            <svg
              width="58"
              height="142"
              viewBox="0 0 58 142"
              class="absolute left-[calc(var(--pad)-20px)] top-0 text-coin"
              aria-hidden="true"
            >
              <path
                d="M32 34C4 62 60 80 32 108"
                fill="none"
                stroke="currentColor"
                stroke-width="3"
              />
              <circle cx="32" cy="34" r="8" fill="currentColor" />
              <circle cx="32" cy="108" r="8" fill="currentColor" />
            </svg>
            <button
              v-for="end in [
                { panel: 'account', label: 'Dari', id: form.accountId, word: 'Sisa', top: 5 },
                { panel: 'to', label: 'Ke', id: form.toAccountId, word: 'Jadi', top: 79 },
              ] as const"
              :key="end.panel"
              type="button"
              :aria-expanded="panel === end.panel"
              :class="['tx-end', panel === end.panel && 'is-on']"
              :style="{ top: `${end.top}px` }"
              @click="openPanel(end.panel)"
            >
              <span class="tx-label w-11 shrink-0">{{ end.label }}</span>
              <span class="flex min-w-0 flex-1 flex-col">
                <span
                  v-if="end.id"
                  class="truncate text-[20px] font-bold leading-[1.15] text-foreground"
                  >{{ accountName(end.id) }}</span
                >
                <span v-else class="truncate text-[18px] font-medium text-muted-foreground">{{
                  end.panel === 'to' ? 'Pilih akun tujuan' : 'Pilih akun asal'
                }}</span>
                <span v-if="end.id" class="truncate text-sm text-muted-foreground">{{
                  balanceLabel(end.id, end.word)
                }}</span>
              </span>
            </button>
            <span
              class="absolute left-[calc(var(--pad)+82px)] right-[calc(var(--pad)+56px)] top-[71px] border-t border-sep"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-label="Tukar akun asal dan tujuan"
              :disabled="!form.toAccountId"
              class="press-icon absolute right-[calc(var(--pad)-6px)] top-[49px] grid size-11 place-items-center rounded-full bg-fill disabled:opacity-40"
              @click="swapAccounts"
            >
              <ArrowUpDown class="size-5" stroke-width="2.2" aria-hidden="true" />
            </button>
          </div>

          <div class="mx-[var(--pad)] border-t border-sep">
            <!-- Tanggal, jam, dan ulangi -->
            <div class="tx-row">
              <button
                type="button"
                :aria-expanded="panel === 'date'"
                :class="['tx-field', panel === 'date' && 'is-on']"
                @click="openPanel('date')"
              >
                <span class="tx-label">Tanggal</span>
                <span class="tx-value">
                  <span class="truncate">{{ dateLabel }}</span>
                  <span class="shrink-0 font-medium text-muted-foreground">{{
                    form.time.replace(':', '.')
                  }}</span>
                </span>
              </button>
              <button
                type="button"
                :aria-label="
                  fromRule ? `Transaksi rutin: ${sourceRuleLabel}` : `Ulangi: ${repeatLabel}`
                "
                aria-haspopup="dialog"
                class="press-icon -mr-2.5 grid h-11 min-w-11 shrink-0 place-items-center"
                @click="repeatOpen = true"
              >
                <span
                  :class="[
                    'flex items-center gap-1',
                    repeatShort || fromRule
                      ? 'h-8 rounded-full bg-foreground pl-2.5 pr-3 text-sm font-bold text-background'
                      : 'text-muted-foreground',
                  ]"
                >
                  <Repeat
                    :class="repeatShort || fromRule ? 'size-[15px]' : 'size-5'"
                    stroke-width="2.2"
                    aria-hidden="true"
                  />{{ fromRule ? 'Rutin' : repeatShort }}
                </span>
              </button>
            </div>

            <template v-if="form.type !== 'transfer'">
              <div class="tx-row">
                <button
                  type="button"
                  :aria-expanded="panel === 'category'"
                  :class="['tx-field', panel === 'category' && 'is-on']"
                  @click="openPanel('category')"
                >
                  <span class="tx-label">Kategori</span>
                  <span v-if="category" class="tx-value">
                    <CatMark v-bind="categories.mark(category.id)" :size="22" />
                    <span class="truncate"
                      ><span v-if="parentName" class="font-medium text-muted-foreground"
                        >{{ parentName }} › </span
                      >{{ categories.label(category.id) }}</span
                    >
                  </span>
                  <span v-else class="tx-value is-empty">Pilih kategori</span>
                </button>
              </div>
              <div class="tx-row">
                <button
                  type="button"
                  :aria-expanded="panel === 'account'"
                  :class="['tx-field', panel === 'account' && 'is-on']"
                  @click="openPanel('account')"
                >
                  <span class="tx-label">Akun</span>
                  <span :class="['tx-value', !accountName(form.accountId) && 'is-empty']"
                    ><span class="truncate">{{
                      accountName(form.accountId) || 'Pilih akun'
                    }}</span></span
                  >
                </button>
              </div>
            </template>
            <div v-else class="tx-row">
              <button
                type="button"
                :aria-expanded="panel === 'fee'"
                :class="['tx-field', panel === 'fee' && 'is-on']"
                @click="((feeOn = true), openPanel('fee'))"
              >
                <span class="tx-label">Biaya</span>
                <span :class="['tx-value', !feeOn && 'is-empty']">
                  <span :class="panel === 'fee' && amountSelected && 'tx-selected'">{{
                    feeOn ? formatPlain(fee) : 'Tidak ada'
                  }}</span>
                  <span
                    v-if="panel === 'fee' && hasOperator(feeTokens)"
                    class="is-empty truncate"
                    >{{ expressionLabel(feeTokens) }}</span
                  >
                </span>
              </button>
              <IosSwitch
                v-model="feeOn"
                label="Catat biaya transfer"
                @update:model-value="
                  (on) => (on ? !fee && (panel = 'fee') : panel === 'fee' && (panel = null))
                "
              />
            </div>

            <!-- Catatan, dengan catatan lama yang melayang di bawahnya -->
            <div class="tx-row relative">
              <label class="tx-field">
                <span class="tx-label">Catatan</span>
                <input
                  ref="noteInput"
                  v-model="form.note"
                  type="text"
                  maxlength="120"
                  autocomplete="off"
                  enterkeyhint="done"
                  placeholder="Indomaret, Budi"
                  class="tx-input"
                  @focus="((panel = null), (noteFocused = true))"
                  @input="noteDismissed = false"
                  @blur="noteFocused = false"
                />
              </label>
              <button
                v-if="canEdit && !editing"
                type="button"
                :aria-label="quickOpen ? 'Sembunyikan Ketik cepat' : 'Tampilkan Ketik cepat'"
                :aria-pressed="quickOpen"
                :title="quickOpen ? 'Sembunyikan Ketik cepat' : 'Ketik cepat, struk, mutasi'"
                :class="[
                  'press-icon -mr-2.5 grid size-11 shrink-0 place-items-center',
                  !quickOpen && 'text-muted-foreground',
                ]"
                @click="toggleQuick"
              >
                <Zap
                  class="size-5"
                  stroke-width="2.2"
                  :fill="quickOpen ? 'currentColor' : 'none'"
                  aria-hidden="true"
                />
              </button>
              <ul
                v-if="noteFocused && !noteDismissed && noteHistory.length"
                role="listbox"
                aria-label="Catatan sebelumnya"
                class="tx-menu absolute left-20 right-0 top-full z-20 m-0 max-h-[184px] list-none overflow-y-auto rounded-[20px] p-0"
              >
                <li v-for="n in noteHistory" :key="n" role="option" aria-selected="false">
                  <button
                    type="button"
                    class="flex h-11 w-full items-center px-4 text-left text-row active:bg-[var(--glass-press)]"
                    @mousedown.prevent
                    @click="pickNote(n)"
                  >
                    <span class="truncate text-muted-foreground"
                      ><template v-for="(p, i) in noteParts(n)" :key="i"
                        ><b v-if="p.match" class="font-bold text-foreground">{{ p.text }}</b
                        ><template v-else>{{ p.text }}</template></template
                      ></span
                    >
                  </button>
                </li>
              </ul>
            </div>
            <div class="tx-row">
              <label class="tx-field">
                <span class="tx-label">Keterangan</span>
                <input
                  v-model="form.description"
                  type="text"
                  maxlength="240"
                  autocomplete="off"
                  placeholder="Detail tambahan"
                  class="tx-input"
                  @focus="panel = null"
                />
              </label>
            </div>
          </div>

          <div
            v-if="form.type === 'income' || (form.type === 'expense' && transaction)"
            class="mx-[var(--pad)] border-t border-sep pb-5 pt-[18px]"
          >
            <LinkSection
              v-if="form.type === 'income'"
              key="income"
              v-model:links="links"
              kind="income"
              :transaction="transaction"
              :amount="amount"
              :error="linkError"
              @fill-amount="(total) => (tokens = fromAmount(total))"
            />
            <LinkSection
              v-else-if="transaction?.type === 'expense'"
              key="expense"
              v-model:links="links"
              kind="expense"
              :transaction="transaction"
              :amount="amount"
              @unlinked="(cut) => (replaced -= cut)"
              @reimburse="recordReimbursement"
            />
          </div>
        </template>
      </div>

      <!-- HP: menempel di bawah layar. Dialog: di bawah kolom kiri -->
      <TxFormActions
        v-if="canEdit && (layout === 'page' ? !panel : layout === 'split' || isAdjustment)"
        :mode="actionMode"
        :can-save="canSave"
        :stacked="layout === 'page'"
        :class="[
          'z-20 shrink-0 bg-background pt-3',
          layout === 'page'
            ? 'sticky bottom-0 mt-auto px-3.5 pb-[max(16px,calc(env(safe-area-inset-bottom,0px)+14px))]'
            : 'px-[18px] pb-[18px]',
        ]"
        @again="save(true)"
        @copy="copyOpen = true"
        @remove="remove"
      />
    </div>

    <!-- Panel isian. iPad dan dialog: selalu ada supaya ukurannya tidak melompat -->
    <Dock
      v-if="shown && !isAdjustment"
      :title="panelTitle"
      :hint="layout === 'split' && isKeypad ? '+ − × ÷ bisa dipakai' : ''"
      :auto="shown === 'date'"
      :contained="layout !== 'page'"
      :bare="bareDock"
      :closable="layout === 'page' || shown !== 'keypad'"
      :class="[
        layout === 'portrait' && 'h-[min(508px,54%)] shrink-0 px-6 pb-[26px] pt-[18px]',
        layout === 'split' && 'px-4 pb-[18px] pt-4',
      ]"
      @close="panel = null"
    >
      <template v-if="layout === 'page' && shown === 'category' && !editing" #actions>
        <button
          type="button"
          class="h-11 px-2.5 text-row font-semibold text-muted-foreground active:opacity-50"
          @click="manageCategories"
        >
          Kelola
        </button>
      </template>
      <div v-if="isKeypad" :class="['flex h-full flex-col', layout === 'portrait' ? 'gap-4' : '']">
        <template v-if="bareDock && canEdit">
          <TxFormActions
            v-if="layout === 'portrait'"
            :mode="actionMode"
            :can-save="canSave"
            raised
            class="shrink-0"
            @again="save(true)"
            @copy="copyOpen = true"
            @remove="remove"
          />
          <IosButton
            v-else
            type="submit"
            block
            class="mb-3 mt-1 h-[52px]! shrink-0 text-[18px]!"
            :disabled="!canSave"
            >{{ editing ? 'Simpan perubahan' : 'Simpan' }}</IosButton
          >
        </template>
        <Keypad
          :class="layout !== 'page' && 'min-h-0 flex-1'"
          :size="layout === 'page' ? 'dock' : 'fill'"
          :has-operator="hasOperator(shown === 'fee' ? feeTokens : tokens)"
          @press="onKey"
        />
      </div>
      <ChoiceGrid
        v-else-if="shown === 'category'"
        :key="`cat-${form.type}`"
        :items="categoryItems"
        :model-value="form.categoryId"
        :hint-of="categoryHint"
        :columns="layout === 'split' ? 3 : 4"
        class="p-0!"
        label="Pilih kategori"
        @select="choose"
      />
      <ChoiceGrid
        v-else-if="shown === 'account' || shown === 'to'"
        :key="shown"
        :items="accountItems(shown === 'to' ? form.accountId : undefined)"
        :model-value="shown === 'to' ? form.toAccountId : form.accountId"
        :columns="layout === 'split' ? 3 : 4"
        class="p-0!"
        :label="shown === 'to' ? 'Pilih akun tujuan' : 'Pilih akun'"
        @select="choose"
      />
      <DatePanel v-else v-model:date="form.date" v-model:time="form.time" />
    </Dock>

    <!-- Ulangi, atau aturan rutin yang mencatat transaksi ini -->
    <IosSheet v-model:open="repeatOpen" :title="fromRule ? 'Transaksi rutin' : 'Ulangi'">
      <p v-if="fromRule" class="mb-1 mt-0 text-body text-muted-foreground">
        Dicatat otomatis dari aturan rutin: <b class="text-foreground">{{ sourceRuleLabel }}</b>
      </p>
      <template v-else>
        <button
          v-for="(o, i) in REPEAT_OPTIONS"
          :key="o.value"
          type="button"
          :aria-pressed="!installment && repeat === o.value"
          :class="['tx-option', i && 'border-t border-sep']"
          @click="pickRepeat(o.value)"
        >
          <span class="flex-1">{{ o.label }}</span>
          <Check v-if="!installment && repeat === o.value" class="size-5" stroke-width="2.6" />
        </button>
        <button
          v-if="form.type === 'expense' && !editing"
          type="button"
          class="tx-option border-t border-sep"
          @click="openInstallment"
        >
          <span class="flex-1">Cicilan…</span>
          <span v-if="installment" class="text-muted-foreground">{{ installment }} bulan</span>
          <Check v-if="installment" class="size-5" stroke-width="2.6" />
        </button>
      </template>
      <template #footer>
        <IosButton
          v-if="fromRule"
          block
          variant="gray"
          @click="navigateTo(`/settings/recurring/${props.transaction!.recurring_rule_id}`)"
          >Kelola aturan rutin</IosButton
        >
        <IosButton v-else block variant="gray" @click="repeatOpen = false">Batal</IosButton>
      </template>
    </IosSheet>

    <!-- Cicilan -->
    <IosSheet v-model:open="installmentOpen" title="Cicilan">
      <p class="mb-1 mt-0 text-body text-muted-foreground">
        Nominal {{ formatPlain(amount) }} dibagi rata; cicilan pertama dicatat sekarang, sisanya
        tiap bulan di tanggal {{ Number(form.date.slice(8)) }}.
      </p>
      <button
        v-for="(r, i) in installmentRows"
        :key="r.months"
        type="button"
        :disabled="!r.plan"
        :aria-pressed="installment === r.months"
        :class="['tx-option disabled:opacity-40', i && 'border-t border-sep']"
        @click="pickInstallment(r.months)"
      >
        <span class="flex-1">{{ r.months }} bulan</span>
        <span class="font-medium text-muted-foreground">{{
          r.plan ? `${formatPlain(r.plan.amount)}/bulan` : 'Isi nominal dulu'
        }}</span>
        <Check v-if="installment === r.months" class="size-5" stroke-width="2.6" />
      </button>
      <template #footer>
        <IosButton block variant="gray" @click="pickInstallment(null)">Tanpa cicilan</IosButton>
      </template>
    </IosSheet>

    <!-- Salin -->
    <IosSheet v-model:open="copyOpen" title="Salin transaksi">
      <button type="button" class="tx-option" @click="copy(false)">Pakai tanggal hari ini</button>
      <button type="button" class="tx-option border-t border-sep" @click="copy(true)">
        <span class="flex-1">Pakai tanggal asli</span>
        <span class="font-medium text-muted-foreground">{{ dateLabel }}</span>
      </button>
      <template #footer>
        <IosButton block variant="gray" @click="copyOpen = false">Batal</IosButton>
      </template>
    </IosSheet>
  </form>
</template>

<style scoped>
/* Jarak tepi isi dan tinggi baris per ukuran layar */
.tx-form {
  --pad: 20px;
  --row: 44px;
}
.tx-form.is-editing {
  --row: 50px;
}
.tx-form.is-portrait {
  --pad: 32px;
  --row: 58px;
}
.tx-form.is-split {
  --pad: 24px;
  --row: 58px;
}
/* Baris isian: label 96px kiri, nilai kanan, dipisah garis tipis */
.tx-row {
  display: flex;
  align-items: center;
}
.tx-row + .tx-row {
  border-top: 1px solid var(--sep);
}
.tx-field {
  display: grid;
  flex: 1;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  min-width: 0;
  min-height: var(--row);
  text-align: left;
}
.tx-label {
  font-size: 15px;
  color: var(--muted-foreground);
}
/* Yang sedang diisi: labelnya bertinta */
.is-on .tx-label {
  font-weight: 700;
  color: var(--foreground);
}
.tx-value {
  display: flex;
  gap: 9px;
  align-items: center;
  min-width: 0;
  font-size: 18px;
  font-weight: 600;
}
.is-empty {
  font-weight: 500;
  color: var(--muted-foreground);
}
.tx-input {
  width: 100%;
  min-width: 0;
  height: var(--row);
  font-size: 18px;
  font-weight: 600;
  background: transparent;
  outline: none;
}
.tx-input::placeholder {
  font-weight: 500;
  color: var(--ter);
}
/* Ujung transfer: akun asal di atas, tujuan di bawah */
.tx-end {
  position: absolute;
  right: calc(var(--pad) + 44px);
  left: calc(var(--pad) + 38px);
  display: flex;
  align-items: center;
  height: 58px;
  text-align: left;
}
/* HP: baris yang diisi tidak boleh tertutup panel atau bar */
.is-page .is-on {
  scroll-margin: 60px 0 400px;
}
/* Nominal terpilih: angka berikutnya menggantinya, seperti teks yang diblok */
.tx-selected {
  display: inline-block;
  border-radius: 0.16em;
  background: var(--fill-2);
  box-shadow: 0 0 0 0.06em var(--fill-2);
  line-height: 0.95;
}
.tx-caret {
  width: 3px;
  height: 0.78em;
  margin-left: 0.06em;
  border-radius: 3px;
  background: var(--coin);
  animation: tx-blink 1.1s steps(1) infinite;
}
@keyframes tx-blink {
  50% {
    opacity: 0;
  }
}
.tx-option {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: 52px;
  font-size: 17px;
  font-weight: 600;
  text-align: left;
}
.tx-option:active {
  opacity: 0.6;
}
.tx-menu {
  background: var(--glass-menu-solid);
  box-shadow:
    var(--shadow-menu),
    0 0 0 0.5px var(--glass-menu-line);
  transform-origin: left top;
  transition:
    transform 200ms var(--ease-out),
    opacity 200ms var(--ease-out);
}
@starting-style {
  .tx-menu {
    opacity: 0;
    transform: scale(0.95);
  }
}
.tx-menu li + li {
  border-top: 1px solid var(--glass-menu-line);
}
@media (prefers-reduced-motion: reduce) {
  .tx-menu {
    transition: opacity 150ms ease;
  }
}
</style>
