<script setup lang="ts">
import { SlidersHorizontal, X } from '@lucide/vue';
import AmountInput from '@/components/base/AmountInput.vue';
import FormField from '@/components/base/FormField.vue';
import Toaster from '@/components/base/Toaster.vue';
import GridPicker from '@/components/data/GridPicker.vue';
import Chip from '@/components/ios/Chip.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosButton from '@/components/ios/IosButton.vue';
import Segmented from '@/components/ios/Segmented.vue';
import TxRow from '@/components/money/TxRow.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { useCategories } from '@/features/categories/useCategories';
import type { SearchFilters } from '@/features/search/api';
import { PAGE_SIZE } from '@/features/search/api';
import { EMPTY_FILTERS, hasFilter, useSearch } from '@/features/search/useSearch';
import { dayParts, groupByDay } from '@/features/transactions/grouping';
import { usePickerItems } from '@/features/transactions/usePickerItems';
import { useTxDisplay } from '@/features/transactions/useTxDisplay';
import { useTxEditor } from '@/features/transactions/useTxEditor';
import { formatPlain } from '@/lib/format';
import { fromLocalInput, MONTHS_SHORT } from '@/lib/time';

// Cari transaksi di catatan dan keterangan, dengan filter jenis, akun,
// kategori, tanggal, dan nominal. Total dihitung dari semua hasil (RPC).
// Kolom carinya sebuah kaca pembesar: bingkai tebal dengan gagang. HP: naik
// dari bawah dengan Batal di kanan, tanggal di atas tiap hasil. Dari 768px
// hasilnya baris tabel dengan kolom tanggal.
definePageMeta({ layout: false });
useHead({ title: 'Cari' });
// iPad/desktop: tetap di dalam kerangka app (sidebar, dialog ubah transaksi)
if (useBreakpoint().md.value) setPageLayout('app');

const filters = useState<SearchFilters>('search:filters', () => ({ ...EMPTY_FILTERS }));
const page = ref(0);
watch(filters, () => (page.value = 0), { deep: true });
const results = useSearch(filters, page);

const accounts = useAccounts();
const categories = useCategories();
const pickerItems = usePickerItems();
const { rowView } = useTxDisplay();
const editor = useTxEditor();
const { closePage } = useFormPage();
const close = () => closePage('/');

const input = ref<HTMLInputElement>();
onMounted(() => input.value?.focus({ preventScroll: true }));
function clearQuery() {
  filters.value.query = '';
  input.value?.focus({ preventScroll: true });
}

// ---------- filter ----------
const showFilters = ref(false);
const TYPES = [
  { value: 'all', label: 'Semua' },
  { value: 'expense', label: 'Keluar' },
  { value: 'income', label: 'Masuk' },
  { value: 'transfer', label: 'Transfer' },
] as const;
const type = computed({
  get: () => filters.value.type ?? 'all',
  set: (v: (typeof TYPES)[number]['value']) => (filters.value.type = v === 'all' ? null : v),
});

type Picker = 'account' | 'category';
const picker = ref<Picker | null>(null);
const pickerList = computed(() =>
  picker.value === 'account'
    ? pickerItems.accountItems()
    : [
        ...pickerItems.categoryItems('expense').filter((i) => i.id !== ''),
        ...pickerItems.categoryItems('income').filter((i) => i.id !== ''),
      ],
);
function choose(id: string) {
  if (picker.value === 'account') filters.value.accountId = id;
  else filters.value.categoryId = id;
  picker.value = null;
}

// Tanggal dalam kalender WIB; "sampai" inklusif
const dateFrom = ref('');
const dateTo = ref('');
watch([dateFrom, dateTo], ([from, to]) => {
  filters.value.from = from ? fromLocalInput(`${from}T00:00`) : null;
  if (to) {
    const end = new Date(fromLocalInput(`${to}T00:00`));
    end.setUTCDate(end.getUTCDate() + 1);
    filters.value.to = end.toISOString();
  } else filters.value.to = null;
});
const min = computed({
  get: () => filters.value.min ?? 0,
  set: (v: number) => (filters.value.min = v || null),
});
const max = computed({
  get: () => filters.value.max ?? 0,
  set: (v: number) => (filters.value.max = v || null),
});

/** Chip ringkas untuk filter yang aktif, masing-masing bisa dihapus */
const chips = computed(() => {
  const f = filters.value;
  const out: { key: keyof SearchFilters | 'date'; label: string }[] = [];
  if (f.type) out.push({ key: 'type', label: TYPES.find((t) => t.value === f.type)!.label });
  if (f.accountId) out.push({ key: 'accountId', label: accounts.name(f.accountId) });
  if (f.categoryId) out.push({ key: 'categoryId', label: categories.label(f.categoryId, true) });
  if (f.from || f.to)
    out.push({ key: 'date', label: `${dateFrom.value || '…'} – ${dateTo.value || '…'}` });
  if (f.min) out.push({ key: 'min', label: `≥ ${formatPlain(f.min)}` });
  if (f.max) out.push({ key: 'max', label: `≤ ${formatPlain(f.max)}` });
  return out;
});
function clearChip(key: keyof SearchFilters | 'date') {
  if (key === 'date') {
    dateFrom.value = '';
    dateTo.value = '';
  } else if (key !== 'query') filters.value = { ...filters.value, [key]: null };
}

// ---------- hasil ----------
const THIS_YEAR = String(new Date().getFullYear());
const days = computed(() =>
  groupByDay(results.data.value?.rows ?? []).map((d) => {
    const p = dayParts(d.key);
    const month = MONTHS_SHORT[Number(d.key.slice(5, 7)) - 1];
    const year = d.key.startsWith(THIS_YEAR) ? '' : ` ${d.key.slice(0, 4)}`;
    return {
      ...d,
      date: `${p.weekdayLong}, ${p.num} ${month}${year}`,
      short: `${p.weekday} ${p.num} ${month}${year}`,
    };
  }),
);
const pages = computed(() => Math.ceil((results.data.value?.count ?? 0) / PAGE_SIZE));
</script>

<template>
  <div data-page-stage class="flex min-h-dvh flex-col bg-background md:-mx-6 xl:-mx-7 xl:-mt-5">
    <header class="sticky top-0 z-30 bg-background pt-[env(safe-area-inset-top,0px)]">
      <div class="grid h-[46px] grid-cols-[1fr_auto_1fr] items-center px-1 md:hidden">
        <span />
        <h1 class="m-0 text-[19px] font-bold tracking-[-0.01em]">Cari</h1>
        <button
          type="button"
          class="h-11 justify-self-end px-3.5 text-bar font-semibold active:opacity-50"
          @click="close"
        >
          Batal
        </button>
      </div>
      <div
        class="flex items-start gap-8 pb-[34px] pl-[18px] pr-[40px] pt-1.5 md:pl-9 md:pr-6 md:pt-6"
      >
        <!-- Kaca pembesar: gagangnya di balik bingkai -->
        <div class="relative min-w-0 flex-1 md:max-w-[660px]">
          <svg
            class="absolute -bottom-[26px] -right-[30px] size-16 md:-bottom-[42px] md:-right-[38px] md:size-20"
            viewBox="0 0 64 64"
            aria-hidden="true"
          >
            <path d="M12 12L52 52" stroke="var(--hat)" stroke-width="16" stroke-linecap="round" />
          </svg>
          <label
            class="relative flex h-[58px] items-center rounded-full border-[5px] border-hat bg-background pl-[19px] pr-1 md:h-[66px] md:border-[6px] md:pl-[22px] md:pr-1.5"
          >
            <input
              ref="input"
              v-model="filters.query"
              type="search"
              enterkeyhint="search"
              autocomplete="off"
              placeholder="Catatan atau keterangan"
              aria-label="Cari catatan atau keterangan"
              class="search-input min-w-0 flex-1 bg-transparent text-[21px] font-semibold caret-coin outline-none placeholder:text-bar placeholder:font-medium placeholder:text-muted-foreground md:text-[25px] md:placeholder:text-xl"
            />
            <IconButton v-if="filters.query" label="Hapus tulisan" @click="clearQuery">
              <X class="size-5" stroke-width="2.4" aria-hidden="true" />
            </IconButton>
          </label>
        </div>
        <button
          type="button"
          class="ml-auto hidden h-[66px] shrink-0 px-3 text-bar font-semibold active:opacity-50 md:block"
          @click="close"
        >
          Batal
        </button>
      </div>
      <div class="flex gap-2 overflow-x-auto px-[18px] pb-3.5 [scrollbar-width:none] md:px-9">
        <Chip size="lg" :on="showFilters" @click="showFilters = !showFilters">
          <SlidersHorizontal class="mr-0.5 size-4" aria-hidden="true" />Filter
        </Chip>
        <Chip v-for="c in chips" :key="c.key" size="lg" on @click="clearChip(c.key)">
          {{ c.label
          }}<X
            class="-mr-1 ml-0.5 size-[15px]"
            stroke-width="2.6"
            :aria-label="`Hapus filter ${c.label}`"
          />
        </Chip>
      </div>
    </header>

    <main class="w-full flex-1 border-t border-sep pb-10">
      <!-- Filter lengkap -->
      <div v-if="showFilters" class="border-b border-sep px-[18px] py-4 md:px-9">
        <div class="flex max-w-[660px] flex-col gap-3.5">
          <Segmented v-model="type" :options="TYPES" label="Jenis transaksi" />
          <div class="grid grid-cols-2 gap-3">
            <FormField label="Akun" for="f-account">
              <button
                id="f-account"
                type="button"
                class="field-input flex items-center text-left"
                @click="picker = picker === 'account' ? null : 'account'"
              >
                <span :class="['truncate', !filters.accountId && 'text-faint']">{{
                  accounts.name(filters.accountId) || 'Semua akun'
                }}</span>
              </button>
            </FormField>
            <FormField label="Kategori" for="f-category">
              <button
                id="f-category"
                type="button"
                class="field-input flex items-center text-left"
                @click="picker = picker === 'category' ? null : 'category'"
              >
                <span :class="['truncate', !filters.categoryId && 'text-faint']">{{
                  filters.categoryId ? categories.label(filters.categoryId, true) : 'Semua kategori'
                }}</span>
              </button>
            </FormField>
          </div>
          <section
            v-if="picker"
            class="overflow-hidden rounded-xl border"
            :aria-label="picker === 'account' ? 'Pilih akun' : 'Pilih kategori'"
          >
            <div class="max-h-[46dvh] overflow-y-auto overscroll-contain">
              <GridPicker
                :key="picker"
                :items="pickerList"
                :model-value="(picker === 'account' ? filters.accountId : filters.categoryId) ?? ''"
                :label="picker === 'account' ? 'Akun' : 'Kategori'"
                @select="choose"
              />
            </div>
          </section>
          <div class="grid grid-cols-2 gap-3">
            <FormField label="Dari tanggal" for="f-from">
              <input
                id="f-from"
                v-model="dateFrom"
                type="date"
                :max="dateTo || undefined"
                class="field-input"
              />
            </FormField>
            <FormField label="Sampai tanggal" for="f-to">
              <input
                id="f-to"
                v-model="dateTo"
                type="date"
                :min="dateFrom || undefined"
                class="field-input"
              />
            </FormField>
            <FormField label="Nominal minimal" for="f-min">
              <AmountInput id="f-min" v-model="min" placeholder="Bebas" />
            </FormField>
            <FormField label="Nominal maksimal" for="f-max">
              <AmountInput id="f-max" v-model="max" placeholder="Bebas" />
            </FormField>
          </div>
        </div>
      </div>

      <!-- Hasil -->
      <EmptyCard
        v-if="!hasFilter(filters)"
        title="Cari di semua transaksi"
        description="Ketik catatan, atau pakai Filter untuk akun, kategori, tanggal, dan nominal."
      />
      <EmptyCard v-else-if="results.isPending.value" title="Mencari…" />
      <EmptyCard
        v-else-if="!results.data.value?.count"
        title="Tidak ditemukan"
        description="Coba kata lain atau longgarkan filternya."
      />
      <template v-else>
        <div
          :class="[
            'flex items-baseline justify-between gap-3 px-[18px] pb-3 pt-3.5 text-[19px] font-extrabold transition-opacity duration-200 md:px-9 md:pt-4 md:text-[22px]',
            results.isPlaceholderData.value && 'opacity-60',
          ]"
          aria-live="polite"
        >
          <span>{{ results.data.value.count.toLocaleString('id-ID') }} transaksi</span>
          <span class="flex gap-3">
            <span v-if="results.data.value.income" class="text-inc"
              >+{{ formatPlain(results.data.value.income) }}</span
            >
            <span v-if="results.data.value.expense">{{
              formatPlain(results.data.value.expense)
            }}</span>
          </span>
        </div>
        <section
          v-for="d in days"
          :key="d.key"
          class="@container border-t border-sep pb-1.5 pt-2 @3xl:py-0"
          :aria-label="d.date"
        >
          <p class="m-0 px-[18px] pt-1 text-label font-semibold text-muted-foreground @3xl:hidden">
            {{ d.date }}
          </p>
          <TxRow
            v-for="t in d.items"
            :id="t.id"
            :key="t.id"
            v-bind="rowView(t)"
            :find="filters.query"
            :date="d.short"
            :selectable="false"
            class="xl:@3xl:min-h-[60px]! @3xl:min-h-[60px]"
            @open="editor.edit(t)"
          />
        </section>
        <div
          v-if="pages > 1"
          class="mx-auto mt-4 flex max-w-[480px] items-center justify-center gap-2 px-[18px] text-label"
        >
          <IosButton variant="gray" class="flex-1" :disabled="page === 0" @click="page--"
            >Sebelumnya</IosButton
          >
          <span class="text-muted-foreground">{{ page + 1 }} / {{ pages }}</span>
          <IosButton variant="gray" class="flex-1" :disabled="page + 1 >= pages" @click="page++"
            >Berikutnya</IosButton
          >
        </div>
      </template>
    </main>
    <Toaster />
  </div>
</template>

<style scoped>
/* Tombol hapus bawaan browser diganti IconButton */
.search-input::-webkit-search-cancel-button {
  display: none;
}
</style>
