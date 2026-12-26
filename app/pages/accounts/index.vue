<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query';
import {
  Archive,
  ArrowDownUp,
  BookOpen,
  Check,
  ChevronDown,
  Ellipsis,
  Eye,
  EyeOff,
  FolderCog,
  FolderInput,
  FolderPlus,
  ListChecks,
  Plus,
  Sigma,
} from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import SortableList from '@/components/data/SortableList.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import MonthNav from '@/components/ios/MonthNav.vue';
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import SplitPane from '@/components/layout/SplitPane.vue';
import AccountDetail from '@/components/money/AccountDetail.vue';
import AccountForm from '@/components/money/AccountForm.vue';
import AccountGroupForm from '@/components/money/AccountGroupForm.vue';
import AccountRow from '@/components/money/AccountRow.vue';
import AccountSection from '@/components/money/AccountSection.vue';
import AccountsHead from '@/components/money/AccountsHead.vue';
import AccountTotalForm from '@/components/money/AccountTotalForm.vue';
import NetWorthSpark from '@/components/money/NetWorthSpark.vue';
import { accountsApi, type Account, type AccountTotal } from '@/features/accounts/api';
import { nextDue } from '@/features/accounts/billing';
import { accountKeys } from '@/features/accounts/keys';
import { groupStyle } from '@/features/accounts/style';
import { useAccountMonths, useAccountYear } from '@/features/accounts/useAccountMonth';
import { useAccountMutations, useAccounts } from '@/features/accounts/useAccounts';
import { splitColumns } from '@/features/accounts/view';
import { useActiveBook } from '@/features/books/useActiveBook';
import type { TablesUpdate } from '@/lib/database.types';
import { formatPlain } from '@/lib/format';
import { dayKey, MONTHS_LONG, MONTHS_SHORT } from '@/lib/time';

// Tab Akun: total per akhir bulan terpilih di kepala, lalu grup akun dengan
// jumlahnya, total akun, yang diarsipkan, dan tren per tahun. Saldo = saldo per
// akhir bulan terpilih (bulan bersama rincian akun; geser daftar, ketuk
// keterangan di kepala, atau navigasi di bar untuk menggantinya). Ketuk total =
// daftar, kepala, dan tren hanya untuk akun di total itu. Tahan baris = pilih
// banyak (pindah grup, arsipkan, atur total, dengan Urungkan).
// HP: ketuk akun = halaman rincian. iPad tegak: grup dua kolom, rincian akun
// terpilih di bawahnya. Mulai 1024px: daftar 440px di kiri, rincian di kanan.
definePageMeta({ layout: 'app' });
useHead({ title: 'Akun' });

const { canEdit, book, bookId } = useActiveBook();
const { accounts, grouped, groups, active, totalViews, totalIdsOf, inTotal } = useAccounts();
const hasTotals = computed(() => totalViews.value.length > 0);
const mutations = useAccountMutations();

// ---------- saldo per akhir bulan terpilih ----------
// Bulan sendiri (mulai bulan berjalan): tidak ikut berganti dari Transaksi/Statistik
const selectedMonth = useSelectedMonth('accounts');
// Ketuk ulang tab Akun (seperti Transaksi) = kembali ke bulan ini
const retap = useState('nav:retap:accounts', () => 0);
watch(retap, () => selectedMonth.goToday());
const { year, month } = selectedMonth;
const monthly = useAccountMonths(year, month);
/** Saldo akhir bulan; tanpa RPC (belum dipasang) = saldo sekarang */
const balanceOf = (a: Account) => monthly.selected(a.id)?.end ?? a.balance;
/** "per akhir Desember"; tahun hanya ditulis kalau bukan tahun berjalan */
const periodLabel = computed(() => {
  if (!monthly.available.value) return 'saldo sekarang';
  const name = MONTHS_LONG[month.value - 1];
  return `per akhir ${name}${year.value === selectedMonth.current.value.year ? '' : ` ${year.value}`}`;
});
// Geser daftar = ganti bulan, sama dengan tab Transaksi
const swipeKey = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`);
const pickerOpen = ref(false);
// Bulan baru dimuat: isi baru masuk setelah datanya tiba (MonthSwipe `loading`), seperti rincian budget
const switching = computed(() => monthly.query.isPlaceholderData.value);

// Total terpilih: kepala, daftar, dan tren hanya untuk akun di total itu
// useState: bertahan saat membuka rincian akun lalu kembali
const scopeId = useState<string | null>('acc:scope', () => null);
const scope = computed(() => totalViews.value.find((t) => t.id === scopeId.value) ?? null);
// Total dihapus/diganti dari halaman lain: kembali ke semua akun
watch(scope, (s) => s || (scopeId.value = null));
function toggleScope(t: AccountTotal) {
  scopeId.value = scopeId.value === t.id ? null : t.id;
  // Total ada di bawah daftar, hasilnya di kepala layar
  window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Aset dan liabilitas dari akun yang ikut total (aturan sama dengan useAccounts) */
const sums = computed(() => {
  if (!accounts.data.value) return {};
  let assets = 0;
  let debts = 0;
  for (const a of scope.value?.accounts ?? active.value) {
    if (!scope.value && !inTotal(a)) continue;
    const b = balanceOf(a);
    if (b >= 0) assets += b;
    else debts -= b;
  }
  return { assets, debts };
});

const views = computed(() => {
  const inScope = scope.value ? new Set(scope.value.accounts.map((a) => a.id)) : null;
  return grouped.value
    .map((g) => {
      const items = g.accounts
        .filter((a) => !inScope || inScope.has(a.id))
        .map((a) => ({ account: a, balance: balanceOf(a) }));
      return {
        ...g,
        accounts: items.map((i) => i.account),
        style: groupStyle(g),
        items,
        total: items.reduce((s, i) => s + i.balance, 0),
      };
    })
    .filter((g) => g.items.length > 0);
});
const totalRows = computed(() =>
  totalViews.value.map((t) => ({
    ...t,
    value: t.accounts.reduce((s, a) => s + balanceOf(a), 0),
  })),
);

// ---------- tren aset bersih ----------
// Chart digeser per tahun: tahun berjalan hanya sampai bulan ini, tahun lain
// penuh Jan–Des. Tahun yang tampil mengikuti bulan terpilih bila berpindah
// tahun lewat panah/geser halaman.
const { current } = selectedMonth;
const MAX_YEARS_BACK = 11;
const viewYear = ref(year.value);
watch(year, (y) => (viewYear.value = y));
const viewEnd = computed(() => (viewYear.value >= current.value.year ? current.value.month : 12));
const yearData = useAccountYear(viewYear, viewEnd);
const canPrevYear = computed(() => viewYear.value > current.value.year - MAX_YEARS_BACK);
const canNextYear = computed(() => viewYear.value < current.value.year);
function shiftYear(delta: 1 | -1) {
  viewYear.value += delta;
}
function pickTrendMonth(key: string) {
  const [y, m] = key.split('-').map(Number) as [number, number];
  selectedMonth.set(y, m);
}
const trend = computed(() => {
  const byAccount = yearData.byAccount.value;
  if (!byAccount) return [];
  return yearData.months.value.map((m, k) => ({
    key: `${m.year}-${m.month}`,
    label: MONTHS_SHORT[m.month - 1]!,
    value: (scope.value
      ? scope.value.accounts
      : active.value.filter((a) => a.include_in_total)
    ).reduce((s, a) => s + (byAccount.get(a.id)?.[k]?.end ?? 0), 0),
  }));
});

const spark = computed(() => ({
  year: viewYear.value,
  canPrev: canPrevYear.value,
  canNext: canNextYear.value,
  points: trend.value,
  current: `${year.value}-${month.value}`,
  loading: yearData.query.isPlaceholderData.value,
  note: !monthly.available.value
    ? 'Tren belum tersedia: database perlu diperbarui.'
    : accounts.isPending.value || yearData.query.isPending.value
      ? 'Memuat…'
      : undefined,
}));

// ---------- grup dilipat (bertahan saat pindah tab) ----------
const collapsed = useState<string[]>('acc:collapsed', () => []);
function setOpen(id: string, open: boolean) {
  collapsed.value = open ? collapsed.value.filter((x) => x !== id) : [...collapsed.value, id];
}

/** Hanya yang perlu diketahui dari daftar: jatuh tempo kartu, atau tidak dihitung di total */
const today = dayKey(new Date());
const subtitleOf = (a: Account, balance: number) => {
  const due =
    a.due_day && balance < 0 && selectedMonth.isCurrent.value ? nextDue(today, a.due_day) : null;
  return [
    due && `Jatuh tempo ${Number(due.slice(8))} ${MONTHS_SHORT[Number(due.slice(5, 7)) - 1]}`,
    !inTotal(a) && 'Tidak ikut total',
  ]
    .filter(Boolean)
    .join(', ');
};

const sorting = ref(false);
const archived = computed(() => (accounts.data.value ?? []).filter((a) => a.archived));
const showArchived = ref(false);

// ---------- susunan bagian ----------
const { md, lg } = useBreakpoint();
type Block =
  | { kind: 'group'; key: string; group: (typeof views.value)[number] }
  | { kind: 'totals' | 'archived'; key: string };
const blocks = computed<Block[]>(() => [
  ...views.value.map((group) => ({ kind: 'group' as const, key: group.id, group })),
  ...(totalRows.value.length || canEdit.value ? [{ kind: 'totals' as const, key: 'totals' }] : []),
  ...(archived.value.length ? [{ kind: 'archived' as const, key: 'archived' }] : []),
]);
/** Perkiraan tinggi bagian di iPad tegak: judul 50px, baris 58px */
function blockHeight(b: Block) {
  const rows =
    b.kind === 'group'
      ? collapsed.value.includes(b.group.id)
        ? 0
        : b.group.items.length
      : b.kind === 'totals'
        ? Math.max(1, totalRows.value.length)
        : showArchived.value
          ? archived.value.length
          : 0;
  return 50 + rows * 58;
}
const columns = computed(() =>
  md.value && !lg.value ? splitColumns(blocks.value, blockHeight) : [blocks.value],
);

// ---------- akun terpilih di layar lebar ----------
const pickedId = useState<string | null>('acc:picked', () => null);
const picked = computed(() => {
  const list = [...views.value.flatMap((g) => g.accounts), ...archived.value];
  return list.find((a) => a.id === pickedId.value) ?? list[0] ?? null;
});
const detail = ref<HTMLElement>();
async function openAccount(a: Account) {
  if (!md.value) return navigateTo(`/accounts/${a.id}`);
  pickedId.value = a.id;
  await nextTick();
  // iPad tegak: rincian ada di bawah daftar; geser secukupnya supaya terlihat
  const top = detail.value?.getBoundingClientRect().top ?? 0;
  const hidden = top - window.innerHeight * 0.55;
  if (hidden > 0) window.scrollBy({ top: hidden, behavior: reduceMotion() ? 'auto' : 'smooth' });
}

// Daftar kiri menempel saat rincian yang panjang digulir; daftar yang lebih
// tinggi dari layar menempel di ujung bawahnya
const side = ref<HTMLElement>();
const sideHeight = ref(0);
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(() => (sideHeight.value = side.value?.offsetHeight ?? 0));
  if (side.value) observer.observe(side.value);
});
onBeforeUnmount(() => observer?.disconnect());

// ---------- pilih banyak: pindah grup, ikut total, arsipkan ----------
const client = useQueryClient();
const toast = useToast();
const selecting = ref(false);
const selected = ref<string[]>([]);
const visible = computed(() => views.value.flatMap((g) => g.accounts));
const chosen = computed(() => visible.value.filter((a) => selected.value.includes(a.id)));
function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id];
}
function toggleAll() {
  selected.value =
    selected.value.length === visible.value.length ? [] : visible.value.map((a) => a.id);
}
function startSelect(a?: Account) {
  if (!canEdit.value) return;
  sorting.value = false;
  selecting.value = true;
  if (a && !selected.value.includes(a.id)) selected.value = [...selected.value, a.id];
}
function stopSelecting() {
  selecting.value = false;
  selected.value = [];
}
watch(sorting, (on) => on && stopSelecting());
// Tombol + disembunyikan selama memilih: bilah aksi ada di tempat yang sama
const hideAdd = useState('ui:selecting', () => false);
watch(selecting, (on) => (hideAdd.value = on));
onBeforeUnmount(() => (hideAdd.value = false));

function tapRow(a: Account) {
  if (selecting.value) toggle(a.id);
  else openAccount(a);
}

const bulkBusy = ref(false);
const BULK_BTN =
  'flex h-[54px] flex-col items-center justify-center gap-0.5 rounded-[18px] bg-fill text-meta font-semibold transition-transform duration-150 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-5';
type Field = 'group_id' | 'include_in_total' | 'archived';
const patchFor = <F extends Field>(field: F, value: Account[F]): TablesUpdate<'accounts'> =>
  ({ [field]: value }) as TablesUpdate<'accounts'>;
/** Ubah satu kolom untuk semua akun terpilih, dengan Urungkan ke nilai lama */
async function bulkSet<F extends Field>(field: F, value: Account[F], message: string) {
  const list = chosen.value;
  if (!list.length) return;
  bulkBusy.value = true;
  try {
    await accountsApi.updateMany(
      list.map((a) => a.id),
      patchFor(field, value),
    );
    await client.invalidateQueries({ queryKey: accountKeys.all });
    stopSelecting();
    const before = new Map<Account[F], string[]>();
    for (const a of list) before.set(a[field], [...(before.get(a[field]) ?? []), a.id]);
    toast.show(`${list.length} akun ${message}`, () =>
      Promise.all([...before].map(([v, ids]) => accountsApi.updateMany(ids, patchFor(field, v))))
        .then(() => client.invalidateQueries({ queryKey: accountKeys.all }))
        .catch((e: Error) => toast.show(e.message)),
    );
  } catch (e) {
    toast.show((e as Error).message);
  } finally {
    bulkBusy.value = false;
  }
}
const groupPicker = ref(false);
const creatingGroup = ref(false);
watch(groupPicker, (open) => open || (creatingGroup.value = false));
function moveTo(groupId: string, name: string) {
  groupPicker.value = false;
  bulkSet('group_id', groupId, `dipindah ke ${name}`);
}

// Total akun: pilih total (atau buat baru) untuk akun terpilih. Satu akun boleh
// masuk beberapa total, jadi pilihan di sini menambahkannya ke total itu.
const totalPicker = ref(false);
const creatingTotal = ref(false);
watch(totalPicker, (open) => open || (creatingTotal.value = false));
/** Masukkan akun terpilih ke satu total, atau keluarkan dari semua total */
async function bulkMembers(totalId: string | null, name: string) {
  const list = chosen.value;
  if (!list.length) return;
  bulkBusy.value = true;
  const ids = list.map((a) => a.id);
  const before = new Map(ids.map((id) => [id, totalIdsOf(id)] as const));
  try {
    if (totalId) await accountsApi.addMembers(bookId.value!, ids, totalId);
    else await accountsApi.clearMembers(ids);
    await client.invalidateQueries({ queryKey: accountKeys.all });
    stopSelecting();
    toast.show(`${list.length} akun ${name}`, () =>
      Promise.all(
        [...before].map(([id, totalIds]) => accountsApi.setMembers(bookId.value!, id, totalIds)),
      )
        .then(() => client.invalidateQueries({ queryKey: accountKeys.all }))
        .catch((e: Error) => toast.show(e.message)),
    );
  } catch (e) {
    toast.show((e as Error).message);
  } finally {
    bulkBusy.value = false;
  }
}
function setTotal(totalId: string | null, name: string) {
  totalPicker.value = false;
  bulkMembers(totalId, totalId ? `masuk ${name}` : 'tidak ikut total');
}

// ---------- urutkan grup (mode Urutkan) ----------
/**
 * Hanya grup berisi akun yang tampil; grup kosong tetap di posisinya di antara
 * mereka, jadi urutan baru diselipkan ke urutan semua grup.
 */
function reorderGroups(ids: string[]) {
  const shown = new Set(ids);
  const next = [...ids];
  const all = (groups.data.value ?? []).map((g) => (shown.has(g.id) ? next.shift()! : g.id));
  mutations.reorderGroups.mutate(all);
}

// ---------- menu … ----------
const menuOpen = ref(false);
function fromMenu(action: () => void) {
  menuOpen.value = false;
  action();
}

// ---------- form (HP: halaman, iPad/desktop: dialog) ----------
const { openAsPage } = useFormPage();
const formOpen = ref(false);
const editing = ref<Account | null>(null);
const formKey = ref(0);
function openForm(account: Account | null) {
  if (openAsPage(account ? `/accounts/${account.id}/edit` : '/accounts/new')) return;
  editing.value = account;
  formKey.value++;
  formOpen.value = true;
}
const totalFormOpen = ref(false);
const editingTotal = ref<AccountTotal | null>(null);
function openTotal(total: AccountTotal | null) {
  // Viewer tidak bisa mengubah: cukup lihat daftar total
  if (!canEdit.value) return navigateTo('/accounts/totals');
  if (openAsPage(total ? `/accounts/totals/${total.id}` : '/accounts/totals/new')) return;
  editingTotal.value = total;
  formKey.value++;
  totalFormOpen.value = true;
}

const LINK =
  'relative text-label font-semibold underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-2.5 active:opacity-60';
</script>

<template>
  <div class="page-bleed pb-6">
    <NavBar title="Akun" :line="lg">
      <template #left>
        <button
          v-if="selecting"
          type="button"
          class="h-11 px-3.5 text-row font-semibold active:opacity-50"
          @click="toggleAll"
        >
          {{ selected.length === visible.length ? 'Batal pilih' : 'Pilih semua' }}
        </button>
        <NuxtLink
          v-else
          to="/settings/books"
          :aria-label="`Buku ${book?.name ?? ''}, ganti buku`"
          class="flex h-11 max-w-[136px] items-center gap-1 px-3.5 text-row font-semibold active:opacity-50 md:hidden"
        >
          <span class="truncate">{{ book?.name }}</span>
          <ChevronDown class="size-[15px] shrink-0" stroke-width="2.6" aria-hidden="true" />
        </NuxtLink>
      </template>
      <template v-if="md" #aside>
        <MonthNav
          :label="selectedMonth.label.value"
          :long-label="selectedMonth.longLabel.value"
          :hint="selectedMonth.rangeHint.value"
          :can-next="selectedMonth.canNext.value"
          @prev="selectedMonth.shift(-1)"
          @next="selectedMonth.shift(1)"
          @pick="pickerOpen = true"
        />
      </template>
      <template #right>
        <button
          v-if="selecting || sorting"
          type="button"
          class="h-11 px-3.5 text-row font-semibold active:opacity-50"
          @click="selecting ? stopSelecting() : (sorting = false)"
        >
          Selesai
        </button>
        <template v-else>
          <IconButton label="Menu akun" @click="menuOpen = true">
            <Ellipsis aria-hidden="true" />
          </IconButton>
          <IconButton v-if="canEdit" label="Tambah akun" @click="openForm(null)">
            <Plus stroke-width="2.2" aria-hidden="true" />
          </IconButton>
        </template>
      </template>
    </NavBar>

    <!-- Belum ada akun: satu kolom penuh, tidak ada rincian di kanan -->
    <SplitPane
      :left="picked ? '440px' : 'minmax(0, 1fr)'"
      :right="picked ? undefined : '0px'"
      from="lg"
      :line="false"
      full
    >
      <div ref="side" class="acc-side" :style="{ '--side-h': `${sideHeight}px` }">
        <!-- Mode Urutkan: urutan grup dulu, lalu urutan akun di dalam tiap grup -->
        <template v-if="sorting">
          <p class="m-0 px-[18px] pb-1 pt-2 text-body text-muted-foreground">
            Seret pegangan di kanan untuk mengubah urutan.
          </p>
          <div class="md:max-lg:columns-2 md:max-lg:gap-5 [&>section]:break-inside-avoid">
            <section v-if="views.length > 1" class="pb-1.5">
              <SectionHeader label="Urutan grup" />
              <SortableList :items="views" label="Urutan grup akun" @reorder="reorderGroups">
                <template #default="{ item }">
                  <GroupRow :title="item.name" :subtitle="`${item.accounts.length} akun`">
                    <template #icon><ToneIcon :icon="item.style.icon" /></template>
                  </GroupRow>
                </template>
              </SortableList>
            </section>
            <section v-for="g in views" :key="g.id" class="border-t border-sep pb-1.5">
              <SectionHeader :label="g.name" />
              <SortableList
                :items="g.accounts"
                :label="`Urutan akun ${g.name}`"
                @reorder="mutations.reorder.mutate"
              >
                <template #default="{ item }">
                  <GroupRow :title="item.name" :value="formatPlain(balanceOf(item))" strong>
                    <template #icon><ToneIcon :icon="g.style.icon" /></template>
                  </GroupRow>
                </template>
              </SortableList>
            </section>
          </div>
        </template>

        <EmptyCard v-else-if="accounts.isPending.value" title="Memuat akun…" />
        <EmptyCard
          v-else-if="!views.length && !scope && !archived.length"
          title="Belum ada akun"
          description="Tambahkan rekening, e-wallet, atau dompet tunai."
        >
          <IosButton v-if="canEdit" @click="openForm(null)">Tambah akun</IosButton>
        </EmptyCard>

        <template v-else>
          <MonthSwipe
            :month-key="swipeKey"
            :prev-label="selectedMonth.neighborLabel(-1)"
            :next-label="selectedMonth.neighborLabel(1)"
            :can-next="selectedMonth.canNext.value"
            :loading="switching"
            :disabled="selecting"
            @shift="selectedMonth.shift"
          >
            <!-- Kepala diam saat pindah bulan (angkanya langsung berganti); hanya daftar yang bergeser -->
            <template #fixed>
              <div class="md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-5">
                <AccountsHead
                  :name="scope?.name"
                  :period="periodLabel"
                  :assets="sums.assets"
                  :debts="sums.debts"
                  :past="!selectedMonth.isCurrent.value"
                  @pick="pickerOpen = true"
                  @today="selectedMonth.goToday()"
                >
                  <!-- Sedang disaring ke satu total: bisa diubah atau dilepas di sini -->
                  <div v-if="scope" class="flex gap-[22px] pt-2">
                    <button type="button" :class="LINK" @click="scopeId = null">Semua akun</button>
                    <button v-if="canEdit" type="button" :class="LINK" @click="openTotal(scope)">
                      Ubah total
                    </button>
                  </div>
                </AccountsHead>
                <NetWorthSpark
                  v-if="md && !lg"
                  v-bind="spark"
                  @pick="pickTrendMonth"
                  @year="shiftYear"
                />
              </div>
            </template>

            <EmptyCard
              v-if="!views.length && scope"
              class="border-t border-sep"
              :title="`${scope.name} belum berisi akun`"
              description="Atur lewat Ubah total, atau tahan akun lalu pilih Atur total."
            />
            <div class="acc-grid md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:gap-5">
              <div v-for="(col, i) in columns" :key="i" class="min-w-0">
                <template v-for="b in col" :key="b.key">
                  <AccountSection
                    v-if="b.kind === 'group'"
                    :label="b.group.name"
                    :aside="formatPlain(b.group.total)"
                    :open="!collapsed.includes(b.group.id)"
                    @update:open="setOpen(b.group.id, $event)"
                  >
                    <AccountRow
                      v-for="r in b.group.items"
                      :key="r.account.id"
                      :icon="b.group.style.icon"
                      :name="r.account.name"
                      :subtitle="subtitleOf(r.account, r.balance)"
                      :balance="formatPlain(r.balance)"
                      :current="md && r.account.id === picked?.id"
                      :selectable="canEdit"
                      :selecting="selecting"
                      :selected="selected.includes(r.account.id)"
                      @open="tapRow(r.account)"
                      @longpress="startSelect(r.account)"
                    />
                  </AccountSection>

                  <!-- Total akun: ketuk = saring layar ini ke akunnya -->
                  <section v-else-if="b.kind === 'totals'" class="border-t border-sep pb-1.5">
                    <SectionHeader label="Total akun">
                      <template #aside>
                        <NuxtLink
                          v-if="totalRows.length"
                          to="/accounts/totals"
                          class="relative shrink-0 after:absolute after:-inset-x-3 after:-inset-y-3 active:opacity-60"
                          >Kelola</NuxtLink
                        >
                      </template>
                    </SectionHeader>
                    <GroupRow
                      v-for="t in totalRows"
                      :key="t.id"
                      bare
                      strong
                      class="md:rounded-[18px]"
                      :title="t.name"
                      :subtitle="`${t.accounts.length} akun${t.on_transactions ? ', tampil di Transaksi' : ''}`"
                      :value="formatPlain(t.value)"
                      :aria-pressed="t.id === scopeId"
                      @click="toggleScope(t)"
                    >
                      <template #icon>
                        <ToneIcon
                          :icon="t.id === scopeId ? Check : Sigma"
                          :class="t.id === scopeId ? 'bg-foreground text-background' : ''"
                        />
                      </template>
                    </GroupRow>
                    <GroupRow
                      v-if="!totalRows.length"
                      bare
                      class="md:rounded-[18px]"
                      title="Total baru"
                      subtitle="Kelompokkan akun, mis. Uang bulanan"
                      @click="openTotal(null)"
                    >
                      <template #icon><ToneIcon :icon="Plus" /></template>
                    </GroupRow>
                  </section>

                  <AccountSection
                    v-else
                    v-model:open="showArchived"
                    label="Diarsipkan"
                    :aside="String(archived.length)"
                  >
                    <AccountRow
                      v-for="a in archived"
                      :key="a.id"
                      :icon="Archive"
                      :name="a.name"
                      :balance="formatPlain(a.balance)"
                      :current="md && a.id === picked?.id"
                      :selectable="false"
                      @open="openAccount(a)"
                    />
                  </AccountSection>
                </template>
              </div>
            </div>
          </MonthSwipe>
          <NetWorthSpark
            v-if="!md || lg"
            class="border-t border-sep pt-1"
            v-bind="spark"
            @pick="pickTrendMonth"
            @year="shiftYear"
          />
        </template>

        <!-- Bilah aksi pilih banyak (kaca, melayang di atas tab bar) -->
        <div
          v-if="selecting"
          class="select-bar sticky bottom-[calc(env(safe-area-inset-bottom,0px)+86px)] z-10 mx-3 mt-4 flex flex-col gap-2 rounded-[22px] px-3 pb-3 pt-2.5 xl:bottom-4"
          role="toolbar"
          aria-label="Aksi untuk akun terpilih"
        >
          <span class="px-1 text-label text-muted-foreground">
            <b class="text-foreground">{{ chosen.length }}</b> dari {{ visible.length }} akun
            dipilih
          </span>
          <div class="grid grid-cols-3 gap-2">
            <button
              type="button"
              :class="BULK_BTN"
              :disabled="!chosen.length || bulkBusy"
              @click="groupPicker = true"
            >
              <FolderInput aria-hidden="true" />Pindah grup
            </button>
            <button
              type="button"
              :class="BULK_BTN"
              :disabled="!chosen.length || bulkBusy"
              @click="bulkSet('archived', true, 'diarsipkan')"
            >
              <Archive aria-hidden="true" />Arsipkan
            </button>
            <button
              v-if="hasTotals"
              type="button"
              :class="BULK_BTN"
              :disabled="!chosen.length || bulkBusy"
              @click="totalPicker = true"
            >
              <Sigma aria-hidden="true" />Atur total
            </button>
            <button
              v-else
              type="button"
              :class="BULK_BTN"
              :disabled="!chosen.length || bulkBusy"
              @click="
                bulkSet(
                  'include_in_total',
                  !chosen.every((a) => a.include_in_total),
                  chosen.every((a) => a.include_in_total)
                    ? 'tidak ikut total aset'
                    : 'ikut total aset',
                )
              "
            >
              <component
                :is="chosen.every((a) => a.include_in_total) ? EyeOff : Eye"
                aria-hidden="true"
              />
              {{ chosen.every((a) => a.include_in_total) ? 'Tidak ikut total' : 'Ikut total' }}
            </button>
          </div>
        </div>
      </div>

      <template v-if="md && picked" #side>
        <div ref="detail"><AccountDetail :id="picked.id" panel /></div>
      </template>
    </SplitPane>

    <MonthPickerSheet
      v-model:open="pickerOpen"
      :year="year"
      :month="month"
      :current="selectedMonth.current.value"
      :max-index="selectedMonth.maxIndex.value"
      @pick="selectedMonth.set"
    />

    <!-- Menu …: total akun, grup, pilih banyak, urutkan, buku -->
    <IosSheet v-model:open="menuOpen" title="Akun">
      <div class="-mx-4">
        <GroupRow
          title="Total akun"
          :subtitle="
            hasTotals ? `${totalViews.length} total` : 'Kelompokkan akun, mis. Uang bulanan'
          "
          chevron
          @click="fromMenu(() => navigateTo('/accounts/totals'))"
        >
          <template #icon><ToneIcon :icon="Sigma" plain /></template>
        </GroupRow>
        <GroupRow
          title="Grup akun"
          subtitle="Tambah, ubah, urutkan grup"
          chevron
          @click="fromMenu(() => navigateTo('/accounts/groups'))"
        >
          <template #icon><ToneIcon :icon="FolderCog" plain /></template>
        </GroupRow>
        <template v-if="canEdit && views.length">
          <GroupRow
            title="Pilih banyak"
            subtitle="Pindah grup, arsipkan, atau atur total sekaligus"
            @click="fromMenu(() => startSelect())"
          >
            <template #icon><ToneIcon :icon="ListChecks" plain /></template>
          </GroupRow>
          <GroupRow
            title="Urutkan"
            subtitle="Urutan grup dan akun"
            @click="fromMenu(() => (sorting = true))"
          >
            <template #icon><ToneIcon :icon="ArrowDownUp" plain /></template>
          </GroupRow>
        </template>
        <GroupRow
          title="Buku"
          :value="book?.name"
          chevron
          @click="fromMenu(() => navigateTo('/settings/books'))"
        >
          <template #icon><ToneIcon :icon="BookOpen" plain /></template>
        </GroupRow>
      </div>
    </IosSheet>

    <!-- Pindah grup -->
    <IosSheet
      v-model:open="groupPicker"
      :title="creatingGroup ? undefined : `Pindahkan ${chosen.length} akun ke`"
      label="Grup baru"
    >
      <!-- Grup tujuan belum ada: buat di sini, akun langsung dipindah ke grup baru -->
      <AccountGroupForm
        v-if="creatingGroup"
        :group="null"
        title-id="group-picker-title"
        @created="(g) => moveTo(g.id, g.name)"
        @close="creatingGroup = false"
      />
      <div v-else class="-mx-4">
        <GroupRow
          title="Grup baru"
          subtitle="Buat grup, lalu pindahkan akunnya ke sana"
          @click="creatingGroup = true"
        >
          <template #icon><ToneIcon :icon="FolderPlus" plain /></template>
        </GroupRow>
        <GroupRow
          v-for="g in groups.data.value"
          :key="g.id"
          :title="g.name"
          :subtitle="groupStyle(g).label"
          @click="moveTo(g.id, g.name)"
        >
          <template #icon><ToneIcon :icon="groupStyle(g).icon" plain /></template>
        </GroupRow>
      </div>
    </IosSheet>

    <!-- Atur total -->
    <IosSheet
      v-model:open="totalPicker"
      :title="creatingTotal ? undefined : `Masukkan ${chosen.length} akun ke`"
      label="Total baru"
    >
      <!-- Total tujuan belum ada: buat di sini, akun langsung dimasukkan -->
      <AccountTotalForm
        v-if="creatingTotal"
        :total="null"
        no-accounts
        title-id="total-picker-title"
        @created="(t) => setTotal(t.id, t.name)"
        @close="creatingTotal = false"
      />
      <div v-else class="-mx-4">
        <GroupRow
          title="Total baru"
          subtitle="Buat total, lalu masukkan akunnya ke sana"
          @click="creatingTotal = true"
        >
          <template #icon><ToneIcon :icon="Plus" plain /></template>
        </GroupRow>
        <GroupRow
          v-for="t in totalViews"
          :key="t.id"
          :title="t.name"
          :subtitle="`${t.accounts.length} akun${t.on_transactions ? ', tampil di Transaksi' : ''}`"
          @click="setTotal(t.id, t.name)"
        >
          <template #icon><ToneIcon :icon="Sigma" plain /></template>
        </GroupRow>
        <GroupRow
          title="Tidak ikut total"
          subtitle="Untuk akun titipan atau yang bukan milikmu"
          @click="setTotal(null, '')"
        >
          <template #icon><ToneIcon :icon="EyeOff" plain /></template>
        </GroupRow>
      </div>
    </IosSheet>

    <Overlay v-model:open="formOpen" labelledby="account-form-title">
      <AccountForm
        :key="formKey"
        :account="editing"
        title-id="account-form-title"
        @close="formOpen = false"
      />
    </Overlay>
    <Overlay v-model:open="totalFormOpen" labelledby="total-form-title">
      <AccountTotalForm
        :key="formKey"
        :total="editingTotal"
        title-id="total-form-title"
        @close="totalFormOpen = false"
      />
    </Overlay>
  </div>
</template>

<style scoped>
/* Daftar akun di samping rincian menempel; yang lebih tinggi dari layar menempel di ujung bawahnya */
@media (min-width: 1024px) {
  .acc-side {
    position: sticky;
    top: min(calc(env(safe-area-inset-top, 0px) + 65px), calc(100dvh - var(--side-h) - 96px));
  }
}
@media (min-width: 1180px) {
  .acc-side {
    top: min(65px, calc(100dvh - var(--side-h) - 16px));
  }
}
/* iPad tegak: satu garis di atas kedua kolom, bukan dua garis yang terputus */
@media (min-width: 768px) and (max-width: 1023.98px) {
  .acc-grid {
    border-top: 1px solid var(--sep);
  }
  .acc-grid > div > :first-child {
    border-top: 0;
  }
}
/* Bilah aksi melayang: Liquid Glass seperti tab bar (solid saat Reduce Transparency lewat token) */
.select-bar {
  background: var(--glass-bar);
  border: 0.5px solid var(--glass-bar-line);
  box-shadow: var(--glass-bar-shadow);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  backdrop-filter: blur(20px) saturate(180%);
}
@media (prefers-reduced-transparency: reduce) {
  .select-bar {
    background: var(--card);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
