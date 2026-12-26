<script setup lang="ts">
import { Camera, ChevronRight, CircleAlert, FileDown, Plus, Sparkles, X } from '@lucide/vue';
import type { BankCommitResult, ReconciledRow, ReconcileStatus } from '#shared/types/bank';
import SaveBar from '@/components/data/SaveBar.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import Chip from '@/components/ios/Chip.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import NavBar from '@/components/ios/NavBar.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import Segmented from '@/components/ios/Segmented.vue';
import ChoiceGrid from './ChoiceGrid.vue';
import EvidenceFolder from './EvidenceFolder.vue';
import ImportMatchRow from './ImportMatchRow.vue';
import ImportRow from './ImportRow.vue';
import ImportStage from './ImportStage.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useActiveBook } from '@/features/books/useActiveBook';
import { useCategories } from '@/features/categories/useCategories';
import {
  initialChoice,
  needsAccount,
  toCommitRow,
  type BankChoice,
} from '@/features/import/bankRows';
import { dayLabel, periodLabel } from '@/features/import/labels';
import { useBankImport } from '@/features/import/useImport';
import { useImportMatches } from '@/features/import/useImportMatches';
import { usePickerItems } from '@/features/transactions/usePickerItems';
import { formatPlain } from '@/lib/format';
import { compressImage } from '@/lib/imageCompression';
import { dayKey } from '@/lib/time';

// Impor mutasi dan foto struk: sumber Bank/Foto, akun, area pilih PDF atau
// deret foto → membaca (map dan kaca pembesar) → hasil baca: bukti dijepit di
// map, baris per status dengan centang (ketuk = lembar kategori, geser kiri =
// lewati), benang merah ke catatan yang mungkin sama → bilah Simpan → progres →
// selesai. File hanya dibaca di server selama permintaan; foto baru dikirim
// setelah "Baca dengan AI" ditekan. Selama membaca, memeriksa, dan menyimpan
// layar dipakai penuh: tab bar dan menu Lainnya disembunyikan (`ui:fokus`).
const props = defineProps<{ source: 'pdf' | 'photo' }>();
const isPhoto = computed(() => props.source === 'photo');

const { bookId, canEdit } = useActiveBook();
const accounts = useAccounts();
const categories = useCategories();
const pickerItems = usePickerItems();
const flow = useBankImport(props.source);
const toast = useToast();

// Sumber Bank/Foto: dua halaman, segmented mengganti halaman tanpa riwayat baru
const SOURCES = [
  { value: 'pdf', label: 'Mutasi bank' },
  { value: 'photo', label: 'Foto struk' },
] as const;
const sourceModel = computed({
  get: () => props.source,
  set: (value: 'pdf' | 'photo') => {
    if (value !== props.source)
      navigateTo(value === 'photo' ? '/settings/import/photo' : '/settings/import/bank', {
        replace: true,
      });
  },
});

// ---------- 1. akun & file ----------
const LAST_ACCOUNT = 'mm-bank-account';
const accountId = ref('');
// Akun terakhir per buku, dipasang begitu daftar akun termuat
watch(
  [bookId, () => accounts.byId.value],
  ([book, byId]) => {
    if (accountId.value && byId.has(accountId.value)) return;
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_ACCOUNT) ?? '{}')[book ?? ''];
      accountId.value = saved && byId.get(saved) && !byId.get(saved)!.archived ? saved : '';
    } catch {
      // Penyimpanan browser tidak tersedia: mulai tanpa pilihan
    }
  },
  { immediate: true },
);
watch(accountId, (id) => {
  if (!id) return;
  needAccount.value = false;
  try {
    const all = JSON.parse(localStorage.getItem(LAST_ACCOUNT) ?? '{}');
    localStorage.setItem(LAST_ACCOUNT, JSON.stringify({ ...all, [bookId.value ?? '']: id }));
  } catch {
    // abaikan
  }
});

const result = ref<BankCommitResult | null>(null);
const preview = computed(() => flow.preview.data.value ?? null);
const compressing = ref(false);
const busy = computed(() => compressing.value || flow.preview.isPending.value);
const step = computed(() =>
  result.value
    ? 'done'
    : flow.commit.isPending.value
      ? 'saving'
      : preview.value
        ? 'review'
        : busy.value
          ? 'reading'
          : 'pick',
);

const focus = useState('ui:fokus', () => false);
watch(step, (s) => (focus.value = s === 'reading' || s === 'review' || s === 'saving'));
onBeforeUnmount(() => (focus.value = false));

const input = ref<HTMLInputElement>();
/** Nama PDF yang sedang dibaca, ditulis di kertasnya */
const pdfName = ref('');
// Foto yang dipilih (boleh beberapa), menunggu tombol Baca dengan AI
const MAX_PHOTOS = 10;
const photos = shallowRef<File[]>([]);
// URL pratinjau per file: dibuat sekali, dilepas hanya saat fotonya dibuang,
// supaya pratinjau lain tidak berkedip waktu satu foto dihapus
const urlOf = new Map<File, string>();
const photoUrls = computed(() =>
  photos.value.map((f) => {
    if (!urlOf.has(f)) urlOf.set(f, URL.createObjectURL(f));
    return urlOf.get(f)!;
  }),
);
watch(photos, (files) => {
  for (const [file, url] of urlOf)
    if (!files.includes(file)) {
      URL.revokeObjectURL(url);
      urlOf.delete(file);
    }
});
onBeforeUnmount(() => urlOf.forEach((url) => URL.revokeObjectURL(url)));
function removePhoto(index: number) {
  photos.value = photos.value.filter((_, i) => i !== index);
}

// ---------- pemilih akun (lembar, isi sama dengan form catat) ----------
// Grid grup→akun dari usePickerItems, komponen yang sama dipakai TransactionForm,
// supaya memilih akun terasa seragam di seluruh app.
const accountSheet = ref(false);
const sourceAccountItems = computed(() => pickerItems.accountItems());
const accountStyle = computed(() => accounts.style(accountId.value));
const accountGroupName = computed(() => {
  const account = accounts.byId.value.get(accountId.value);
  const group = account?.group_id ? accounts.groupById.value.get(account.group_id) : undefined;
  return group?.name ?? 'Tanpa grup';
});

function pickAccount(id: string) {
  accountId.value = id;
  accountSheet.value = false;
}

// Tombol tetap bisa diketuk tanpa akun: buka pemilih akun, jangan diam saja
const needAccount = ref(false);
function withAccount(run: () => void) {
  if (accountId.value) return run();
  needAccount.value = true;
  accountSheet.value = true;
}

function choose(event: Event) {
  const picked = [...((event.target as HTMLInputElement).files ?? [])];
  (event.target as HTMLInputElement).value = '';
  if (!picked.length || !accountId.value) return;
  result.value = null;
  flow.commit.reset();
  flow.preview.reset();
  if (!isPhoto.value) {
    pdfName.value = picked[0]!.name;
    return upload(picked[0]!);
  }
  // Foto baru ditambahkan ke yang sudah dipilih, maksimal MAX_PHOTOS
  const next = [...photos.value, ...picked];
  if (next.length > MAX_PHOTOS)
    toast.show(
      `Maksimal ${MAX_PHOTOS} foto sekali baca, ${next.length - MAX_PHOTOS} tidak dipakai`,
    );
  photos.value = next.slice(0, MAX_PHOTOS);
}

/** Foto: dikecilkan dulu di HP, lalu dikirim bersama untuk dibaca */
async function readPhoto() {
  if (!photos.value.length) return;
  compressing.value = true;
  try {
    upload(await Promise.all(photos.value.map((f) => compressImage(f))));
  } finally {
    compressing.value = false;
  }
}

function upload(file: File | File[]) {
  flow.preview.mutate(
    { file, accountId: accountId.value },
    {
      onSuccess: (p) => {
        choices.value = Object.fromEntries(p.rows.map((r) => [r.dedupeKey, initialChoice(r)]));
        showRecorded.value = false;
        tab.value = p.rows.some((r) => r.status === 'baru') ? 'baru' : (firstTab(p.rows) ?? 'baru');
      },
    },
  );
}

function startOver() {
  result.value = null;
  photos.value = [];
  selecting.value = false;
  selected.value = new Set();
  flow.preview.reset();
  flow.commit.reset();
}

// ---------- 2. pencocokan ----------
const choices = ref<Record<string, BankChoice>>({});
const choice = (r: ReconciledRow) => choices.value[r.dedupeKey]!;

const TAB_ORDER: ReconcileStatus[] = ['baru', 'transfer', 'ragu', 'tercatat'];
const TAB_LABEL: Record<ReconcileStatus, string> = {
  baru: 'Baru',
  transfer: 'Transfer',
  ragu: 'Ragu',
  tercatat: 'Tercatat',
};
const tab = ref<ReconcileStatus>('baru');
watch(tab, () => {
  selecting.value = false;
  selected.value = new Set();
});
const byStatus = computed(() => {
  const map = new Map<ReconcileStatus, ReconciledRow[]>(TAB_ORDER.map((s) => [s, []]));
  for (const r of preview.value?.rows ?? []) map.get(r.status)!.push(r);
  return map;
});
const firstTab = (rows: ReconciledRow[]) => TAB_ORDER.find((s) => rows.some((r) => r.status === s));
const tabs = computed(() =>
  TAB_ORDER.filter((s) => byStatus.value.get(s)!.length).map((s) => ({
    value: s,
    label: `${TAB_LABEL[s]} ${byStatus.value.get(s)!.length}`,
  })),
);
const HINT: Record<ReconcileStatus, string> = {
  baru: 'Ketuk untuk ganti kategori, geser ke kiri untuk melewati.',
  transfer: 'Perpindahan antar akunmu sendiri.',
  ragu: 'Mirip catatan yang sudah ada di tanggal berbeda.',
  tercatat: 'Sudah ada di buku, tidak disimpan lagi.',
};

/**
 * Hasil baca pendek tampil sekaligus, satu bagian per status. Mutasi panjang
 * dibagi per tab status, lalu per hari.
 */
const LIST_MAX = 20;
const tabbed = computed(
  () => (preview.value?.rows.length ?? 0) > LIST_MAX && tabs.value.length > 1,
);
interface Section {
  key: string;
  label: string;
  status: ReconcileStatus;
  rows: ReconciledRow[];
}
const sections = computed<Section[]>(() => {
  if (!tabbed.value)
    return TAB_ORDER.map((s) => ({
      key: s,
      label: TAB_LABEL[s],
      status: s,
      rows: byStatus.value.get(s)!,
    })).filter((s) => s.rows.length);
  const groups = new Map<string, ReconciledRow[]>();
  for (const r of byStatus.value.get(tab.value) ?? []) {
    const list = groups.get(r.date) ?? [];
    list.push(r);
    groups.set(r.date, list);
  }
  return [...groups].map(([day, rows]) => ({
    key: `${tab.value}-${day}`,
    label: dayLabel(day),
    status: tab.value,
    rows,
  }));
});
/** Yang sudah tercatat dilipat, hanya perlu dilihat kalau penasaran */
const showRecorded = ref(false);

function rowView(r: ReconciledRow) {
  const c = choice(r);
  const when = tabbed.value ? r.time : dayLabel(r.date);
  const view = (parts: (string | null)[], warn = false) => ({
    subtitle: parts.filter(Boolean).join(', '),
    warn,
  });
  if (r.status === 'tercatat') return view(['Sudah tercatat', when]);
  if (c.transfer) {
    const other = accounts.name(c.counterAccountId);
    return other
      ? view([`${r.direction === 'out' ? 'Ke' : 'Dari'} ${other}`, when])
      : view(['Pilih akun lawan transfer'], true);
  }
  return view([categories.label(c.categoryId, true) || 'Tanpa kategori', when]);
}

// Baris Ragu dihubungkan ke catatan di buku yang mungkin sama
const matches = useImportMatches(
  computed(() =>
    [...new Set((byStatus.value.get('ragu') ?? []).flatMap((r) => r.matchIds))].sort(),
  ),
);
function matchViews(r: ReconciledRow) {
  if (r.status !== 'ragu') return [];
  return r.matchIds.flatMap((id) => {
    const t = matches.value.get(id);
    if (!t) return [];
    const category = categories.label(t.category_id);
    return {
      id,
      title: t.note || category || 'Tanpa catatan',
      subtitle: ['Di buku', category, dayLabel(dayKey(t.occurred_at))].filter(Boolean).join(', '),
      amount: formatPlain(t.amount),
    };
  });
}

// Pilih banyak: ubah kategori sekaligus
const selecting = ref(false);
const selected = ref(new Set<string>());
function toggleSelecting() {
  selecting.value = !selecting.value;
  selected.value = new Set();
}
function tapRow(r: ReconciledRow) {
  if (!selecting.value) return openPicker([r]);
  const next = new Set(selected.value);
  if (next.has(r.dedupeKey)) next.delete(r.dedupeKey);
  else next.add(r.dedupeKey);
  selected.value = next;
}
function toggleInclude(r: ReconciledRow) {
  const c = choice(r);
  c.include = !c.include;
}

// ---------- lembar pilihan kategori / akun ----------
const pickerOpen = ref(false);
const pickerRows = ref<ReconciledRow[]>([]);
const pickerMode = ref<'category' | 'account'>('category');
const pickerDirection = computed(() => pickerRows.value[0]?.direction ?? 'out');
const pickerTitle = computed(() =>
  pickerRows.value.length > 1
    ? `${pickerMode.value === 'category' ? 'Kategori' : 'Akun lawan'} untuk ${pickerRows.value.length} baris`
    : pickerRows.value[0]?.note || pickerRows.value[0]?.counterparty || 'Kategori',
);
const pickerModes = computed(() => [
  {
    value: 'category' as const,
    label: pickerDirection.value === 'in' ? 'Pemasukan' : 'Pengeluaran',
  },
  { value: 'account' as const, label: 'Transfer' },
]);

function openPicker(rows: ReconciledRow[], mode?: 'category' | 'account') {
  if (!rows.length) return;
  pickerRows.value = rows;
  pickerMode.value = mode ?? (rows.every((r) => choice(r).transfer) ? 'account' : 'category');
  pickerOpen.value = true;
}

const selectedRows = () =>
  (preview.value?.rows ?? []).filter((r) => selected.value.has(r.dedupeKey));
/** Semua baris yang sedang tampil, kecuali yang sudah tercatat */
const tabRows = computed(() =>
  sections.value.flatMap((s) => (s.status === 'tercatat' ? [] : s.rows)),
);
const allSelected = computed(
  () => !!tabRows.value.length && tabRows.value.every((r) => selected.value.has(r.dedupeKey)),
);
function toggleAll() {
  selected.value = allSelected.value ? new Set() : new Set(tabRows.value.map((r) => r.dedupeKey));
}

/** Ubah sekaligus: kategori (satu arah), akun lawan transfer, atau lewati/pakai */
function pickSelected(mode: 'category' | 'account' = 'category') {
  const rows = selectedRows();
  if (mode === 'account') return openPicker(rows, 'account');
  // Kategori pemasukan dan pengeluaran berbeda: ambil arah yang paling banyak
  const outs = rows.filter((r) => r.direction === 'out');
  const ins = rows.filter((r) => r.direction === 'in');
  const target = outs.length >= ins.length ? outs : ins;
  const skipped = rows.length - target.length;
  if (skipped)
    toast.show(
      `${skipped} baris ${target === outs ? 'pemasukan' : 'pengeluaran'} tidak ikut, pilih terpisah`,
    );
  openPicker(target, 'category');
}
function includeSelected(include: boolean) {
  for (const r of selectedRows()) choice(r).include = include;
  selecting.value = false;
  selected.value = new Set();
}

const pickerCategoryItems = computed(() =>
  pickerItems.categoryItems(pickerDirection.value === 'in' ? 'income' : 'expense'),
);
const pickerAccountItems = computed(() => pickerItems.accountItems(accountId.value));
const pickerValue = computed(() => {
  const c = pickerRows.value.length === 1 ? choice(pickerRows.value[0]!) : null;
  if (!c) return '__none__';
  return pickerMode.value === 'category' ? (c.categoryId ?? '') : (c.counterAccountId ?? '');
});

function pick(id: string) {
  for (const r of pickerRows.value) {
    const c = choice(r);
    if (pickerMode.value === 'category') {
      c.transfer = false;
      c.categoryId = id || null;
    } else {
      c.transfer = true;
      c.counterAccountId = id;
    }
    c.include = true;
  }
  pickerOpen.value = false;
  selecting.value = false;
  selected.value = new Set();
}

// ---------- simpan ----------
const included = computed(() =>
  (preview.value?.rows ?? []).filter((r) => r.status !== 'tercatat' && choice(r).include),
);
const missingAccount = computed(() => included.value.filter((r) => needsAccount(choice(r))).length);

function save() {
  const p = preview.value;
  if (!p || missingAccount.value) return;
  flow.commit.mutate(
    {
      filename: p.filename,
      rows: included.value.map((r) => toCommitRow(r, choice(r), accountId.value)),
    },
    { onSuccess: (r) => (result.value = r) },
  );
}

// ---------- ringkasan ----------
const n = (value: number) => value.toLocaleString('id-ID');
const BANK_LABEL = { seabank: 'SeaBank', jago: 'Jago', photo: 'Foto' } as const;
const period = computed(() => {
  const p = preview.value?.period;
  return p ? periodLabel(p.from, p.to) : '';
});
/** Total hasil baca sama dengan total di file: tanda tidak ada baris yang hilang */
const totalsMatch = computed(() => {
  const p = preview.value;
  return p?.declared ? p.declared.in === p.totals.in && p.declared.out === p.totals.out : null;
});
const lastBalance = computed(() => {
  const rows = preview.value?.rows ?? [];
  const last = [...rows].reverse().find((r) => r.balance != null);
  return last?.balance ?? null;
});
const appBalance = computed(() => accounts.byId.value.get(accountId.value)?.balance ?? null);
/** Foto yang tidak menghasilkan baris, ditampilkan supaya tidak hilang diam-diam */
const unreadPhotos = computed(() => (preview.value?.photos ?? []).filter((p) => p.error));

// ---------- map bukti ----------
const root = ref<HTMLElement>();
const width = useElementWidth(root);
const { md, lg } = useBreakpoint();
const folderScale = computed(() =>
  lg.value ? 1.2 : md.value ? 1.6 : Math.min(1, (width.value - 40) / 350),
);
const folderTitle = computed(() => {
  const count = `${n(preview.value?.rows.length ?? 0)} transaksi`;
  return isPhoto.value ? `${photos.value.length} foto, ${count}` : count;
});
const folderNote = computed(() => {
  const left = preview.value?.quotaLeft;
  if (isPhoto.value) return left == null ? '' : `Sisa ${left} foto hari ini`;
  return totalsMatch.value ? 'Cocok dengan file' : '';
});
/** Kertas untuk PDF: ringkasan yang tertera di mutasinya */
const paperLines = computed(() => {
  const p = preview.value;
  if (!p) return [];
  return [
    { label: 'Masuk', value: formatPlain(p.totals.in) },
    { label: 'Keluar', value: formatPlain(p.totals.out) },
    ...(lastBalance.value == null
      ? []
      : [{ label: 'Saldo akhir', value: formatPlain(lastBalance.value) }]),
  ];
});
</script>

<template>
  <div
    ref="root"
    :class="[
      'page-bleed',
      step === 'review' &&
        'flex min-h-[calc(100dvh-env(safe-area-inset-bottom,0px)-20px)] flex-col md:min-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-36px)] xl:min-h-[calc(100dvh-20px)]',
    ]"
  >
    <NavBar
      :title="isPhoto ? 'Foto struk' : 'Mutasi bank'"
      back="Impor"
      back-to="/settings/import"
      :line="step === 'pick' || md"
    >
      <template v-if="step === 'review'" #right>
        <button
          type="button"
          class="h-11 px-3.5 text-row font-semibold active:opacity-50 md:rounded-full md:bg-fill md:px-4"
          @click="startOver"
        >
          Ganti<span class="hidden md:inline">{{ isPhoto ? ' foto' : ' file' }}</span>
        </button>
      </template>
    </NavBar>

    <input
      ref="input"
      type="file"
      :accept="isPhoto ? 'image/*' : '.pdf,application/pdf'"
      :multiple="isPhoto"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      @change="choose"
    />

    <!-- ---------- 1. akun & file ---------- -->
    <div v-if="step === 'pick'" class="pb-8 md:max-w-[640px] md:px-[18px]">
      <div class="px-[18px] pb-1 pt-3">
        <Segmented v-model="sourceModel" :options="SOURCES" label="Sumber" animated />
      </div>

      <GroupedList label="Masuk ke akun">
        <GroupRow
          :title="accounts.name(accountId) || 'Pilih akun'"
          :subtitle="accountId ? accountGroupName : 'Ketuk untuk memilih'"
          chevron
          @click="accountSheet = true"
        >
          <template #icon
            ><ToneIcon :icon="accountStyle.icon" :tone="accountStyle.tone"
          /></template>
        </GroupRow>
      </GroupedList>
      <p
        v-if="needAccount && !accountId"
        class="m-0 px-[18px] pb-3 text-label font-semibold text-bad"
        role="alert"
      >
        Pilih dulu akunnya.
      </p>

      <!-- PDF: area pilih file -->
      <div v-if="!isPhoto" class="border-t border-sep px-[18px] pt-4">
        <button
          type="button"
          :disabled="!canEdit"
          class="imp-drop flex w-full flex-col items-center gap-1.5 rounded-[24px] bg-fill px-5 py-8 text-center disabled:opacity-50"
          @click="withAccount(() => input?.click())"
        >
          <FileDown class="mb-1.5 size-9" stroke-width="2" aria-hidden="true" />
          <b class="text-xl font-extrabold">Pilih PDF mutasi</b>
          <span class="text-body leading-[1.4] text-muted-foreground"
            >SeaBank dan Jago. File dibaca lalu dibuang, kata sandi bank tidak pernah diminta.</span
          >
        </button>
      </div>

      <!-- Foto: deret foto, belum dikirim sampai Baca dengan AI -->
      <template v-else>
        <div
          class="flex gap-2.5 overflow-x-auto border-t border-sep px-[18px] pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <span
            v-for="(url, i) in photoUrls"
            :key="url"
            class="relative h-[132px] w-24 shrink-0 overflow-hidden rounded-[16px] bg-fill"
          >
            <img
              :src="url"
              :alt="`Foto ${i + 1}: ${photos[i]?.name ?? ''}`"
              class="size-full object-cover"
            />
            <button
              type="button"
              class="absolute right-0 top-0 grid size-11 place-items-center active:scale-90"
              :aria-label="`Hapus foto ${i + 1}`"
              @click="removePhoto(i)"
            >
              <span
                class="grid size-[26px] place-items-center rounded-full bg-foreground text-background [&_svg]:size-3.5"
                ><X stroke-width="2.8" aria-hidden="true"
              /></span>
            </button>
          </span>
          <button
            v-if="photos.length < MAX_PHOTOS"
            type="button"
            :disabled="!canEdit"
            :class="[
              'imp-drop flex shrink-0 flex-col items-center justify-center gap-1 bg-fill disabled:opacity-50',
              photos.length ? 'h-[132px] w-24 rounded-[16px]' : 'h-[148px] w-full rounded-[24px]',
            ]"
            aria-label="Tambah foto"
            @click="withAccount(() => input?.click())"
          >
            <Plus v-if="photos.length" class="size-7" stroke-width="2.2" aria-hidden="true" />
            <Camera v-else class="size-9" stroke-width="2" aria-hidden="true" />
            <span :class="photos.length ? 'text-label font-bold' : 'text-xl font-extrabold'">{{
              photos.length ? 'Foto' : 'Pilih foto'
            }}</span>
          </button>
        </div>
        <SettingsNote class="pt-2.5!">
          <template v-if="photos.length"
            ><b class="text-foreground">{{ photos.length }} foto dipilih.</b> Belum dikirim, periksa
            dulu fotonya.</template
          >
          <template v-else
            >Struk belanja atau screenshot riwayat GoPay, ShopeePay, dan dompet digital lain.
            Maksimal {{ MAX_PHOTOS }} foto sekali baca.</template
          >
        </SettingsNote>
        <div class="px-[18px]">
          <IosButton block :disabled="!canEdit || !photos.length" @click="withAccount(readPhoto)">
            <Sparkles aria-hidden="true" />{{
              photos.length > 1 ? `Baca ${photos.length} foto dengan AI` : 'Baca dengan AI'
            }}
          </IosButton>
        </div>
        <SettingsNote class="pt-2.5!">
          Foto dikirim ke AI hanya setelah kamu menekan tombol ini, dan tidak disimpan.
        </SettingsNote>
      </template>

      <p v-if="flow.preview.error.value" class="imp-alert pt-3 text-bad" role="alert">
        <CircleAlert aria-hidden="true" />{{ flow.preview.error.value.message }}
      </p>
      <SettingsNote v-if="!canEdit" class="pt-3!">
        Peranmu di buku ini hanya melihat, jadi tidak bisa mengimpor.
      </SettingsNote>
    </div>

    <!-- ---------- membaca ---------- -->
    <ImportStage
      v-else-if="step === 'reading'"
      state="reading"
      :photo="isPhoto ? photoUrls[0] : ''"
      :name="pdfName"
      :title="isPhoto ? `Membaca ${photos.length} foto` : 'Membaca mutasi'"
      :text="
        isPhoto
          ? 'AI membaca tanggal, nominal, dan catatan…'
          : 'Mencocokkan dengan catatan yang sudah ada…'
      "
    />

    <!-- ---------- 2. hasil baca ---------- -->
    <div
      v-else-if="step === 'review' && preview"
      class="flex flex-1 flex-col lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:gap-x-[26px] lg:pl-9"
    >
      <!-- Bukti dan ringkasannya; di layar mendatar menetap di kiri -->
      <div class="pt-3 md:pt-5 lg:sticky lg:top-16 lg:self-start lg:pt-[26px]">
        <EvidenceFolder :title="folderTitle" :note="folderNote" :scale="folderScale">
          <img
            v-if="isPhoto"
            :src="photoUrls[0]"
            alt="Foto yang dibaca"
            class="size-full object-cover object-top"
          />
          <div v-else class="flex flex-col px-4 pt-3.5 text-meta leading-normal">
            <b class="text-center text-body font-extrabold">{{ BANK_LABEL[preview.bank] }}</b>
            <span class="mb-2 text-center text-[var(--paper-sub)]">{{ period }}</span>
            <span
              v-for="l in paperLines"
              :key="l.label"
              class="flex justify-between gap-2 text-[var(--paper-sub)]"
              >{{ l.label }}<b class="font-bold text-[var(--paper-ink)]">{{ l.value }}</b></span
            >
          </div>
          <template v-if="photoUrls.length > 1" #behind>
            <img :src="photoUrls[1]" alt="" class="size-full object-cover object-top" />
          </template>
        </EvidenceFolder>

        <div
          class="flex flex-col gap-1 px-[18px] pt-3 text-label leading-[1.4] text-muted-foreground md:px-[90px] lg:px-1"
        >
          <span
            >Masuk ke <b class="font-bold text-foreground">{{ accounts.name(accountId) }}</b
            ><template v-if="period">, {{ period }}</template
            >.<template v-if="isPhoto">
              Dibaca AI, jadi periksa nominal dan tanggalnya sebelum menyimpan.</template
            ></span
          >
          <span v-if="totalsMatch === false" class="imp-alert px-0! text-warn"
            ><CircleAlert aria-hidden="true" />Total hasil baca beda dengan total di file, periksa
            lagi.</span
          >
          <span
            v-if="lastBalance != null && appBalance != null && lastBalance !== appBalance"
            class="imp-alert px-0! text-warn"
            ><CircleAlert aria-hidden="true" />Saldo akhir di file {{ formatPlain(lastBalance) }},
            di aplikasi {{ formatPlain(appBalance) }}.</span
          >
          <span v-for="p in unreadPhotos" :key="p.name" class="imp-alert px-0! text-warn"
            ><CircleAlert aria-hidden="true" /><span
              ><b class="font-bold">{{ p.name }}</b> tidak terbaca: {{ p.error }}</span
            ></span
          >
        </div>
      </div>

      <div class="flex min-w-0 flex-1 flex-col md:px-[72px] lg:px-0 lg:pt-1.5">
        <div v-if="tabbed" class="px-[18px] pb-1 pt-4">
          <Segmented v-model="tab" :options="tabs" label="Status mutasi" />
        </div>
        <div v-if="tabbed" class="flex items-center gap-2 pl-[18px] pr-2.5 pt-1.5">
          <p class="m-0 flex-1 text-label text-muted-foreground">{{ HINT[tab] }}</p>
          <button
            v-if="tab !== 'tercatat'"
            type="button"
            class="h-9 shrink-0 px-2 text-body font-semibold active:opacity-50"
            :aria-pressed="selecting"
            @click="toggleSelecting"
          >
            {{ selecting ? 'Selesai' : 'Pilih' }}
          </button>
        </div>

        <section
          v-for="(s, i) in sections"
          :key="s.key"
          :class="!tabbed && i > 0 && 'mt-2.5 border-t border-sep'"
        >
          <SectionHeader v-if="tabbed" :label="s.label" :aside="`${s.rows.length}`" />
          <button
            v-else-if="s.status === 'tercatat'"
            type="button"
            class="flex w-full items-center gap-[7px] px-[18px] pb-1 pt-4 text-left text-[19px] font-extrabold active:opacity-50 md:text-[21px]"
            :aria-expanded="showRecorded"
            @click="showRecorded = !showRecorded"
          >
            {{ s.label }}
            <span class="flex-1 text-body font-semibold text-muted-foreground md:text-row">{{
              s.rows.length
            }}</span>
            <ChevronRight
              :class="['imp-chev size-[18px] text-chevron', showRecorded && 'rotate-90']"
              stroke-width="2.6"
              aria-hidden="true"
            />
          </button>
          <div v-else class="flex min-h-[50px] items-center pl-[18px] pr-2.5 pt-3">
            <h2
              class="m-0 flex flex-1 items-baseline gap-[7px] text-[19px] font-extrabold md:text-[21px]"
            >
              {{ s.label }}
              <span class="text-body font-semibold text-muted-foreground md:text-row">{{
                s.rows.length
              }}</span>
            </h2>
            <button
              v-if="i === 0 && tabRows.length > 1"
              type="button"
              class="h-9 shrink-0 px-2 text-body font-semibold active:opacity-50"
              :aria-pressed="selecting"
              @click="toggleSelecting"
            >
              {{ selecting ? 'Selesai' : 'Pilih' }}
            </button>
          </div>
          <p
            v-if="!tabbed && s.status !== 'baru' && s.status !== 'tercatat'"
            class="m-0 px-[18px] pb-1 text-label text-muted-foreground"
          >
            {{ HINT[s.status] }}
          </p>

          <template v-if="tabbed || s.status !== 'tercatat' || showRecorded">
            <template v-for="r in s.rows" :key="r.dedupeKey">
              <ImportRow
                v-bind="rowView(r)"
                :title="r.note || r.counterparty"
                :amount="formatPlain(r.amount)"
                :direction="r.direction"
                :included="r.status === 'tercatat' || choice(r).include"
                :readonly="r.status === 'tercatat'"
                :linked="r.status === 'ragu'"
                :selecting="selecting"
                :selected="selected.has(r.dedupeKey)"
                @open="tapRow(r)"
                @toggle="toggleInclude(r)"
              />
              <ImportMatchRow
                v-for="(m, k) in matchViews(r)"
                :key="m.id"
                :title="m.title"
                :subtitle="m.subtitle"
                :amount="m.amount"
                :first="k === 0"
              />
            </template>
          </template>
        </section>

        <p v-if="flow.commit.error.value" class="imp-alert pt-3 text-bad" role="alert">
          <CircleAlert aria-hidden="true" />{{ flow.commit.error.value.message }}
        </p>

        <div class="min-h-0 flex-1" />
        <SaveBar low class="md:mx-[58px] lg:mx-[18px]">
          <template v-if="selecting">
            <span class="min-w-0 flex-1 text-row">
              <b class="text-[19px] font-extrabold">{{ selected.size }}</b> dipilih
            </span>
            <button
              type="button"
              class="h-11 px-3 text-body font-semibold active:opacity-50"
              @click="toggleAll"
            >
              {{ allSelected ? 'Batal pilih semua' : 'Pilih semua' }}
            </button>
          </template>
          <template v-else>
            <span class="min-w-0 flex-1 text-row leading-tight">
              <span v-if="missingAccount" class="text-label text-warn"
                >{{ missingAccount }} transfer belum ada akun lawannya</span
              >
              <template v-else-if="included.length">
                <b class="text-[19px] font-extrabold">{{ n(included.length) }}</b> akan disimpan
              </template>
              <template v-else>Belum ada yang dipilih</template>
            </span>
            <IosButton
              class="h-[52px]! px-[30px]!"
              :disabled="!included.length || !!missingAccount || !canEdit"
              @click="save"
              >Simpan</IosButton
            >
          </template>
          <template v-if="selecting" #more>
            <div
              :class="[
                'flex w-full flex-wrap gap-1.5 [&>button]:px-3.5',
                !selected.size && 'pointer-events-none opacity-40',
              ]"
              :aria-disabled="!selected.size || undefined"
            >
              <Chip size="lg" @click="pickSelected('category')">Kategori</Chip>
              <Chip size="lg" @click="pickSelected('account')">Transfer</Chip>
              <Chip size="lg" @click="includeSelected(false)">Lewati</Chip>
              <Chip size="lg" @click="includeSelected(true)">Pakai</Chip>
            </div>
          </template>
        </SaveBar>
      </div>
    </div>

    <!-- ---------- 3. menyimpan ---------- -->
    <ImportStage
      v-else-if="step === 'saving'"
      state="saving"
      :title="`Menyimpan ${n(included.length)} transaksi`"
      text="Mencocokkan dengan catatan yang sudah ada…"
    />

    <!-- ---------- 4. hasil ---------- -->
    <ImportStage
      v-else-if="step === 'done' && result"
      state="done"
      :title="
        result.inserted ? `${n(result.inserted)} transaksi tersimpan` : 'Tidak ada transaksi baru'
      "
      :text="`Bisa dibatalkan dari Riwayat impor.${result.duplicates ? ` ${n(result.duplicates)} sudah pernah diimpor, dilewati.` : ''}`"
    >
      <IosButton block to="/">Lihat transaksi</IosButton>
      <IosButton block variant="gray" @click="startOver">{{
        isPhoto ? 'Baca foto lain' : 'Impor lagi'
      }}</IosButton>
    </ImportStage>

    <IosSheet v-model:open="accountSheet" title="Pilih akun">
      <ChoiceGrid
        key="source-acc"
        :items="sourceAccountItems"
        :model-value="accountId"
        label="Pilih akun"
        @select="pickAccount"
      />
    </IosSheet>

    <IosSheet v-model:open="pickerOpen" :title="pickerTitle">
      <Segmented v-model="pickerMode" :options="pickerModes" label="Jenis transaksi" class="mb-3" />
      <ChoiceGrid
        v-if="pickerMode === 'category'"
        :key="`cat-${pickerDirection}`"
        :items="pickerCategoryItems"
        :model-value="pickerValue"
        label="Pilih kategori"
        @select="pick"
      />
      <ChoiceGrid
        v-else
        key="acc"
        :items="pickerAccountItems"
        :model-value="pickerValue"
        :label="pickerDirection === 'out' ? 'Transfer ke akun' : 'Transfer dari akun'"
        @select="pick"
      />
    </IosSheet>
  </div>
</template>

<style scoped>
.imp-drop {
  transition: transform 160ms var(--ease-out);
}
.imp-drop:active {
  transform: scale(0.98);
}
.imp-chev {
  transition: transform 200ms var(--ease-out);
}
.imp-alert {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  padding-inline: 18px;
  font-size: var(--text-label);
  font-weight: 600;
  line-height: 1.4;
}
.imp-alert svg {
  width: 17px;
  height: 17px;
  flex: none;
  margin-top: 1px;
}
</style>
