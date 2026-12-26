<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query';
import {
  Archive,
  ArrowDownUp,
  BookOpen,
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
import MonthPickerSheet from '@/components/ios/MonthPickerSheet.vue';
import MonthSwipe from '@/components/ios/MonthSwipe.vue';
import NavBar from '@/components/ios/NavBar.vue';
import SectionHeader from '@/components/ios/SectionHeader.vue';
import AccountForm from '@/components/money/AccountForm.vue';
import AccountGroupForm from '@/components/money/AccountGroupForm.vue';
import AccountRow from '@/components/money/AccountRow.vue';
import AccountSection from '@/components/money/AccountSection.vue';
import AccountTotalForm from '@/components/money/AccountTotalForm.vue';
import AccountTotals from '@/components/money/AccountTotals.vue';
import { accountsApi, type Account, type AccountTotal } from '@/features/accounts/api';
import { nextDue } from '@/features/accounts/billing';
import { accountKeys } from '@/features/accounts/keys';
import { groupStyle } from '@/features/accounts/style';
import {
  monthAt,
  monthIndex,
  seriesOf,
  sumsOf,
  windowEnd,
  windowLabel,
  type TotalRow,
} from '@/features/accounts/totals';
import { useAccountYear } from '@/features/accounts/useAccountMonth';
import { useAccountMutations, useAccounts } from '@/features/accounts/useAccounts';
import { usePickedAccount } from '@/features/accounts/usePickedAccount';
import { useActiveBook } from '@/features/books/useActiveBook';
import type { TablesUpdate } from '@/lib/database.types';
import { formatPlain } from '@/lib/format';
import { dayKey, MONTHS_LONG, MONTHS_SHORT } from '@/lib/time';

// Daftar akun: semua total dengan grafiknya di atas (AccountTotals), lalu grup
// akun dengan jumlahnya (tertutup sampai diketuk) dan yang diarsipkan. Saldo =
// saldo per akhir bulan terpilih (bulan bersama rincian akun; ganti lewat grafik,
// geser layar, atau ketuk keterangan di atas). Total yang terbuka menyaring
// daftar ke akunnya. Tahan baris = pilih banyak (pindah grup, arsipkan, atur
// total, dengan Urungkan).
// Dipakai dua kali: halaman /accounts di HP, dan kolom kiri yang menetap mulai
// 768px (`pane`, layouts/app.vue). Di sana semua yang dibuka tampil di kanan.
const props = withDefaults(defineProps<{ pane?: boolean }>(), { pane: false });
provide('in-pane', props.pane);

const { canEdit, book, bookId } = useActiveBook();
const { accounts, grouped, groups, active, totalViews, totalIdsOf, inTotal } = useAccounts();
const hasTotals = computed(() => totalViews.value.length > 0);
const mutations = useAccountMutations();

// ---------- saldo per akhir bulan terpilih ----------
// Bulan sendiri (mulai bulan berjalan): tidak ikut berganti dari Transaksi/Statistik
const selectedMonth = useSelectedMonth('accounts');
// Ketuk ulang tab Akun (seperti Transaksi) = kembali ke bulan ini
const retap = useState('nav:retap:accounts', () => 0);
watch(retap, () => {
  selectedMonth.goToday();
  if (props.pane) scrollTop();
});
const { year, month, current } = selectedMonth;
// Satu permintaan berisi 12 bulan yang memuat bulan terpilih: cukup untuk grafik
// semua total dan saldo tiap akun, jadi pindah bulan di dalamnya tidak memuat lagi
const at = computed(() => monthIndex({ year: year.value, month: month.value }));
const now = computed(() => monthIndex(current.value));
const chartEnd = computed(() => windowEnd(at.value, now.value));
const chart = useAccountYear(
  computed(() => monthAt(chartEnd.value).year),
  computed(() => monthAt(chartEnd.value).month),
);
/** false hanya kalau RPC terbukti belum ada (bukan saat memuat) */
const available = computed(() => chart.query.data.value?.byAccount !== null);
/** Posisi bulan terpilih di data yang termuat; selama memuat tahun lain tetap di posisi lama */
const loadedIndex = computed<number>((old) => {
  const k = chart.months.value.findIndex((m) => monthIndex(m) === at.value);
  return k >= 0 ? k : (old ?? 0);
});
/** Bulan di bawah jari selama grafik diseret; bulan bersama baru diganti saat dilepas */
const scrub = ref<number | null>(null);
const shownIndex = computed(() => scrub.value ?? loadedIndex.value);
const shownMonth = computed(() =>
  scrub.value === null ? monthAt(at.value) : chart.months.value[scrub.value]!,
);
/** Saldo akhir bulan; tanpa RPC (belum dipasang) = saldo sekarang */
const balanceOf = (a: Account) =>
  chart.byAccount.value?.get(a.id)?.[shownIndex.value]?.end ?? a.balance;
/** "per akhir Desember"; tahun hanya ditulis kalau bukan tahun berjalan */
const periodLabel = computed(() => {
  if (!available.value) return 'saldo sekarang';
  const m = shownMonth.value;
  return `per akhir ${MONTHS_LONG[m.month - 1]}${m.year === current.value.year ? '' : ` ${m.year}`}`;
});
// Geser daftar = ganti bulan, sama dengan tab Transaksi
const swipeKey = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}`);
const pickerOpen = ref(false);
// Bulan baru dimuat: isi baru masuk setelah datanya tiba (MonthSwipe `loading`), seperti rincian budget
const switching = computed(() => chart.query.isPlaceholderData.value);

// Total yang terbuka (null = semua akun): daftar di bawahnya hanya akun di total itu
// useState: bertahan saat membuka rincian akun lalu kembali
const scopeId = useState<string | null>('acc:scope', () => null);
const scope = computed(() => totalViews.value.find((t) => t.id === scopeId.value) ?? null);
// Total dihapus/diganti dari halaman lain: kembali ke semua akun
watch(scope, (s) => s || (scopeId.value = null));
/** Kolom kiri digulir sendiri; di HP yang digulir layarnya */
const root = ref<HTMLElement>();
function scrollTop() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scroller = root.value?.closest('[data-pane-scroll]') ?? window;
  scroller.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
}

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

// ---------- baris total dan grafiknya ----------
function totalRow(id: string | null, name: string, list: Account[]): TotalRow {
  const by = chart.byAccount.value;
  const sums = sumsOf(list.map(balanceOf));
  return {
    id,
    name,
    note: `${list.length} akun`,
    value: sums.assets - sums.debts,
    ...sums,
    values: by
      ? seriesOf(
          list.map((a) => a.id),
          by,
        )
      : [],
    onTransactions: false,
  };
}
const totalRows = computed<TotalRow[]>(() => {
  // Aturan "ikut total" sama dengan useAccounts, untuk angka maupun grafiknya
  const counted = active.value.filter(inTotal);
  const all = totalRow(null, 'Semua akun', counted);
  if (counted.length < active.value.length)
    all.note = `${counted.length} dari ${active.value.length} akun`;
  return [
    all,
    ...totalViews.value.map((t) => ({
      ...totalRow(t.id, t.name, t.accounts),
      onTransactions: t.on_transactions,
    })),
  ];
});
const MAX_YEARS_BACK = 11;
const head = computed(() => ({
  rows: totalRows.value,
  openId: scope.value?.id ?? null,
  period: periodLabel.value,
  past: at.value !== now.value,
  labels: chart.months.value.map((m) => MONTHS_SHORT[m.month - 1]!),
  active: shownIndex.value,
  range: windowLabel(chartEnd.value),
  canPrev: chartEnd.value > now.value - MAX_YEARS_BACK * 12,
  canNext: chartEnd.value < now.value,
  loading: switching.value,
  note: available.value ? undefined : 'Grafik belum tersedia: database perlu diperbarui.',
  canEdit: canEdit.value,
}));
function setMonth(index: number) {
  const m = monthAt(index);
  selectedMonth.set(m.year, m.month);
}
function pickMonth(k: number) {
  const m = chart.months.value[k];
  if (m) setMonth(monthIndex(m));
}
function shiftYear(delta: 1 | -1) {
  setMonth(Math.min(now.value, at.value + delta * 12));
}
function editTotal(id: string) {
  openTotal(totalViews.value.find((t) => t.id === id) ?? null);
}

// ---------- grup dilipat (pilihan bertahan saat pindah tab) ----------
// Tertutup sampai diketuk. Selama memilih banyak semuanya terbuka supaya akunnya terlihat
const opened = useState<string[]>('acc:opened', () => []);
const isOpen = (id: string) => selecting.value || opened.value.includes(id);
function setOpen(id: string, open: boolean) {
  if (selecting.value) return;
  opened.value = open ? [...opened.value, id] : opened.value.filter((x) => x !== id);
}

/** Hanya yang perlu diketahui dari daftar: jatuh tempo kartu, atau tidak dihitung di total */
const today = dayKey(new Date());
const subtitleOf = (a: Account, balance: number) => {
  const due =
    a.due_day && balance < 0 && monthIndex(shownMonth.value) === now.value
      ? nextDue(today, a.due_day)
      : null;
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

// ---------- akun yang terbuka di kolom kanan ----------
const { currentRoute } = useRouter();
const { picked, pick } = usePickedAccount();
const currentId = computed(() => {
  if (!props.pane) return null;
  const id = currentRoute.value.params.id;
  if (currentRoute.value.path.replace(/\/+$/, '') === '/accounts') return picked.value?.id ?? null;
  return typeof id === 'string' ? id : null;
});
function openAccount(a: Account) {
  pick(a.id);
  return navigateTo(`/accounts/${a.id}`);
}

// ---------- pilih banyak: pindah grup, ikut total, arsipkan ----------
const client = useQueryClient();
const toast = useToast();
const selecting = ref(false);
const listTop = ref<HTMLElement>();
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
  // Dari menu: total memenuhi layar, jadi langsung ke akun yang mau dipilih
  if (!a) nextTick(() => listTop.value?.scrollIntoView({ block: 'start' }));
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
</script>

<template>
  <div
    ref="root"
    :class="pane ? 'pb-[calc(env(safe-area-inset-bottom,0px)+110px)] xl:pb-6' : 'page-bleed pb-6'"
  >
    <NavBar title="Akun">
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

    <div :class="pane && 'px-[18px]'">
      <!-- Mode Urutkan: urutan grup dulu, lalu urutan akun di dalam tiap grup -->
      <template v-if="sorting">
        <p class="m-0 px-[18px] pb-1 pt-2 text-body text-muted-foreground">
          Seret pegangan di kanan untuk mengubah urutan.
        </p>
        <div>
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
          quiet
          @shift="selectedMonth.shift"
        >
          <!-- Total diam saat pindah bulan (angkanya langsung berganti); hanya daftar yang bergeser -->
          <template #fixed>
            <AccountTotals
              v-bind="head"
              @open="(id) => (scopeId = id)"
              @edit="editTotal"
              @month="pickerOpen = true"
              @today="selectedMonth.goToday()"
              @scrub="(k) => (scrub = k)"
              @pick="pickMonth"
              @year="shiftYear"
            />
          </template>

          <div
            ref="listTop"
            class="scroll-mt-[calc(env(safe-area-inset-top,0px)+60px)]"
            aria-hidden="true"
          />
          <EmptyCard
            v-if="!views.length && scope"
            class="border-t border-sep"
            :title="`${scope.name} belum berisi akun`"
            description="Atur lewat Ubah total, atau tahan akun lalu pilih Atur total."
          />
          <AccountSection
            v-for="g in views"
            :key="g.id"
            :label="g.name"
            :aside="formatPlain(g.total)"
            :open="isOpen(g.id)"
            @update:open="setOpen(g.id, $event)"
          >
            <AccountRow
              v-for="r in g.items"
              :key="r.account.id"
              :icon="g.style.icon"
              :name="r.account.name"
              :subtitle="subtitleOf(r.account, r.balance)"
              :balance="formatPlain(r.balance)"
              :current="r.account.id === currentId"
              :selectable="canEdit"
              :selecting="selecting"
              :selected="selected.includes(r.account.id)"
              @open="tapRow(r.account)"
              @longpress="startSelect(r.account)"
            />
          </AccountSection>

          <!-- Belum punya total sendiri: ajakan membuatnya -->
          <section v-if="!hasTotals && canEdit" class="border-t border-sep py-1.5">
            <GroupRow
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
            v-if="archived.length"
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
              :current="a.id === currentId"
              :selectable="false"
              @open="openAccount(a)"
            />
          </AccountSection>
        </MonthSwipe>
      </template>

      <!-- Bilah aksi pilih banyak (kaca, melayang di atas tab bar) -->
      <div
        v-if="selecting"
        class="select-bar sticky bottom-[calc(env(safe-area-inset-bottom,0px)+86px)] z-10 mx-3 mt-4 flex flex-col gap-2 rounded-[22px] px-3 pb-3 pt-2.5 xl:bottom-4"
        role="toolbar"
        aria-label="Aksi untuk akun terpilih"
      >
        <span class="px-1 text-label text-muted-foreground">
          <b class="text-foreground">{{ chosen.length }}</b> dari {{ visible.length }} akun dipilih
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

    <!-- Kolom kiri menempel (lapisan sendiri), jadi dialognya keluar supaya menutupi kolom kanan -->
    <Teleport to="body" :disabled="!pane">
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
    </Teleport>
  </div>
</template>

<style scoped>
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
