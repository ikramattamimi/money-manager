<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query';
import { ArrowDownUp, Check, ChevronRight, Plus } from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import CatMark from '@/components/data/CatMark.vue';
import CheckDot from '@/components/data/CheckDot.vue';
import SaveBar from '@/components/data/SaveBar.vue';
import SortableList from '@/components/data/SortableList.vue';
import Chip from '@/components/ios/Chip.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IconButton from '@/components/ios/IconButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import Segmented from '@/components/ios/Segmented.vue';
import CategoryForm from '@/components/money/CategoryForm.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import { categoriesApi, type Category, type CategoryKind } from '@/features/categories/api';
import { categoryKeys } from '@/features/categories/keys';
import { displayName } from '@/features/categories/mark';
import { useCategories, useCategoryMutations } from '@/features/categories/useCategories';

// Kategori: Pengeluaran/Pemasukan, per kategori utama dengan subnya. Ketuk =
// ubah; Urutkan = seret pegangan; Pilih = jadikan sub, jadikan utama, atau
// arsipkan sekaligus (dengan Urungkan). Arsip bisa dibuka di bawah.
definePageMeta({ layout: 'app' });
useHead({ title: 'Kategori' });

const { canEdit } = useActiveBook();
const categories = useCategories();
const mutations = useCategoryMutations();

const KINDS = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
] as const;
const kind = ref<CategoryKind>('expense');
const sorting = ref(false);

const tree = computed(() => categories.tree(kind.value));
const archived = computed(() =>
  (categories.data.value ?? []).filter((c) => c.kind === kind.value && c.archived),
);
const showArchived = ref(false);
/** Mode urutkan: kategori utama, lalu sub tiap induk yang punya lebih dari satu */
const sortGroups = computed(() => [
  { key: 'utama', label: 'Kategori utama', items: tree.value as Category[] },
  ...tree.value
    .filter((p) => p.children.length > 1)
    .map((p) => ({
      key: p.id,
      label: `Sub ${displayName(p.name)}`,
      items: p.children as Category[],
    })),
]);

// ---------- pilih banyak: jadikan sub, jadikan utama, arsipkan ----------
const client = useQueryClient();
const toast = useToast();
const selecting = ref(false);
const selected = ref<string[]>([]);
const visible = computed(() => tree.value.flatMap((p) => [p, ...p.children]));
const chosen = computed(() => visible.value.filter((c) => selected.value.includes(c.id)));
function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((x) => x !== id)
    : [...selected.value, id];
}
function toggleAll() {
  selected.value =
    selected.value.length === visible.value.length ? [] : visible.value.map((c) => c.id);
}
function stopSelecting() {
  selecting.value = false;
  selected.value = [];
}
watch([sorting, kind], () => stopSelecting());

const bulkBusy = ref(false);
type Field = 'parent_id' | 'archived';
/** Ubah satu kolom untuk kategori terpilih, dengan Urungkan ke nilai lama */
async function bulkSet<F extends Field>(
  list: Category[],
  field: F,
  value: Category[F],
  message: string,
) {
  if (!list.length) return;
  bulkBusy.value = true;
  try {
    await categoriesApi.updateMany(
      list.map((c) => c.id),
      { [field]: value },
    );
    await client.invalidateQueries({ queryKey: categoryKeys.all });
    stopSelecting();
    const before = new Map<Category[F], string[]>();
    for (const c of list) before.set(c[field], [...(before.get(c[field]) ?? []), c.id]);
    toast.show(`${list.length} kategori ${message}`, () =>
      Promise.all([...before].map(([v, ids]) => categoriesApi.updateMany(ids, { [field]: v })))
        .then(() => client.invalidateQueries({ queryKey: categoryKeys.all }))
        .catch((e: Error) => toast.show(e.message)),
    );
  } catch (e) {
    toast.show((e as Error).message);
  } finally {
    bulkBusy.value = false;
  }
}

/** Kategori utama yang punya sub tidak bisa jadi sub (hanya 2 level) */
const hasChildren = (c: Category) => tree.value.some((p) => p.id === c.id && p.children.length);
const parentPicker = ref(false);
const parentChoices = computed(() => tree.value.filter((p) => !selected.value.includes(p.id)));
function makeSubOf(parent: Category) {
  parentPicker.value = false;
  const list = chosen.value.filter((c) => !hasChildren(c) && c.id !== parent.id);
  const skipped = chosen.value.length - list.length;
  if (skipped) toast.show(`${skipped} kategori yang punya sub tidak dipindah`);
  bulkSet(list, 'parent_id', parent.id, `jadi sub ${displayName(parent.name)}`);
}
function makeMain() {
  bulkSet(
    chosen.value.filter((c) => c.parent_id),
    'parent_id',
    null,
    'jadi kategori utama',
  );
}

const formOpen = ref(false);
const editing = ref<Category | null>(null);
const session = ref(0);
const { openAsPage } = useFormPage();
function openForm(category: Category | null) {
  if (!canEdit.value) return;
  const path = category
    ? `/settings/categories/${category.id}`
    : `/settings/categories/new?kind=${kind.value}`;
  if (openAsPage(path)) return;
  editing.value = category;
  session.value++;
  formOpen.value = true;
}
</script>

<template>
  <SettingsPage title="Kategori">
    <template v-if="canEdit" #right>
      <IconButton
        :label="sorting ? 'Selesai mengurutkan' : 'Urutkan kategori'"
        accent
        :aria-pressed="sorting"
        @click="sorting = !sorting"
      >
        <component :is="sorting ? Check : ArrowDownUp" />
      </IconButton>
      <IconButton label="Kategori baru" accent @click="openForm(null)"><Plus /></IconButton>
    </template>
    <template #bar>
      <div class="px-[18px] pb-2.5 pt-1 md:max-w-[640px] md:px-9">
        <Segmented v-model="kind" :options="KINDS" label="Jenis kategori" />
      </div>
    </template>

    <div
      v-if="canEdit && tree.length && !sorting"
      class="flex items-center gap-2 pb-1 pl-[18px] pr-2.5 pt-2"
    >
      <span class="flex-1 text-label text-muted-foreground">{{
        selecting ? 'Ketuk kategori untuk memilih' : 'Pindah, jadikan sub, atau arsipkan sekaligus'
      }}</span>
      <button
        type="button"
        class="h-9 shrink-0 px-2 text-body font-semibold active:opacity-50"
        :aria-pressed="selecting"
        @click="selecting ? stopSelecting() : (selecting = true)"
      >
        {{ selecting ? 'Selesai' : 'Pilih' }}
      </button>
    </div>

    <EmptyCard v-if="categories.isPending.value" title="Memuat kategori…" />
    <EmptyCard
      v-else-if="!tree.length"
      title="Belum ada kategori"
      description="Tambahkan kategori untuk mengelompokkan transaksi."
    />

    <!-- Urutkan: kategori utama, lalu subkategori di dalam masing-masing induk -->
    <template v-else-if="sorting">
      <SettingsNote class="pt-3!">
        Seret pegangan di kanan untuk mengubah urutan di pilihan kategori.
      </SettingsNote>
      <GroupedList
        v-for="g in sortGroups"
        :key="g.key"
        :label="g.label"
        :class="g.key !== 'utama' && 'pl-6'"
      >
        <SortableList
          :items="g.items"
          :label="`Urutan ${g.label}`"
          @reorder="mutations.reorder.mutate"
        >
          <template #default="{ item }">
            <span class="flex min-h-[50px] items-center gap-3 pl-[18px]">
              <CatMark v-bind="categories.mark(item.id)" :size="26" />
              <b class="truncate text-bar font-semibold">{{ displayName(item.name) }}</b>
            </span>
          </template>
        </SortableList>
      </GroupedList>
    </template>

    <!-- Satu bagian per kategori utama, subkategorinya menjorok di bawahnya -->
    <template v-else>
      <GroupedList v-for="p in tree" :key="p.id" class="pb-0!">
        <GroupRow
          v-for="c in [p, ...p.children]"
          :key="c.id"
          :value="c.id === p.id && p.children.length ? `${p.children.length} sub` : undefined"
          :chevron="canEdit && !selecting"
          :class="c.id === p.id ? '' : ['min-h-[47px]!', selecting ? 'pl-10!' : 'pl-[62px]!']"
          :aria-pressed="selecting ? selected.includes(c.id) : undefined"
          v-on="canEdit ? { click: () => (selecting ? toggle(c.id) : openForm(c)) } : {}"
        >
          <template #icon>
            <CheckDot v-if="selecting" :on="selected.includes(c.id)" />
            <CatMark v-bind="categories.mark(c.id)" :size="c.id === p.id ? 32 : 26" />
          </template>
          <b :class="['truncate text-bar', c.id === p.id ? 'font-bold' : 'font-medium']">{{
            displayName(c.name)
          }}</b>
        </GroupRow>
      </GroupedList>
    </template>

    <template v-if="archived.length && !sorting">
      <button
        type="button"
        class="flex w-full items-center gap-1.5 border-t border-sep px-[18px] pb-2 pt-3.5 text-left text-body font-bold text-muted-foreground active:opacity-50"
        :aria-expanded="showArchived"
        @click="showArchived = !showArchived"
      >
        <ChevronRight
          :class="['cat-chev size-4', showArchived && 'rotate-90']"
          stroke-width="2.6"
          aria-hidden="true"
        />
        Diarsipkan, {{ archived.length }}
      </button>
      <template v-if="showArchived">
        <GroupRow
          v-for="c in archived"
          :key="c.id"
          :title="categories.label(c.id, true)"
          subtitle="Tidak muncul di pilihan, transaksi lama tetap"
          :chevron="canEdit"
          class="opacity-70"
          v-on="canEdit ? { click: () => openForm(c) } : {}"
        >
          <template #icon><CatMark v-bind="categories.mark(c.id)" :size="32" /></template>
        </GroupRow>
      </template>
    </template>

    <SaveBar v-if="selecting">
      <span class="min-w-0 flex-1 text-row">
        <b class="text-[19px] font-extrabold">{{ chosen.length }}</b> dipilih
      </span>
      <button
        type="button"
        class="h-11 px-3 text-body font-semibold active:opacity-50"
        @click="toggleAll"
      >
        {{
          chosen.length === visible.length && visible.length ? 'Batal pilih semua' : 'Pilih semua'
        }}
      </button>
      <template #more>
        <div :class="['flex flex-wrap gap-2', bulkBusy && 'pointer-events-none opacity-40']">
          <span :class="!chosen.length && 'pointer-events-none opacity-40'">
            <Chip size="lg" @click="parentPicker = true">Jadikan sub</Chip>
          </span>
          <span :class="!chosen.some((c) => c.parent_id) && 'pointer-events-none opacity-40'">
            <Chip size="lg" @click="makeMain">Jadikan utama</Chip>
          </span>
          <span :class="!chosen.length && 'pointer-events-none opacity-40'">
            <Chip size="lg" @click="bulkSet(chosen, 'archived', true, 'diarsipkan')">Arsipkan</Chip>
          </span>
        </div>
      </template>
    </SaveBar>

    <IosSheet v-model:open="parentPicker" :title="`Jadikan ${chosen.length} kategori sub dari`">
      <GroupRow
        v-for="p in parentChoices"
        :key="p.id"
        :title="displayName(p.name)"
        :subtitle="p.children.length ? `${p.children.length} sub` : 'Belum ada sub'"
        @click="makeSubOf(p)"
      >
        <template #icon><CatMark v-bind="categories.mark(p.id)" :size="32" /></template>
      </GroupRow>
    </IosSheet>

    <Overlay v-model:open="formOpen" labelledby="category-form-title">
      <CategoryForm
        :key="session"
        :category="editing"
        :kind="kind"
        title-id="category-form-title"
        @close="formOpen = false"
      />
    </Overlay>
  </SettingsPage>
</template>

<style scoped>
.cat-chev {
  transition: transform 200ms var(--ease-out);
}
</style>
