<script setup lang="ts">
import type { GridItem } from '@/components/data/GridPicker.vue';
import CatMark from '@/components/data/CatMark.vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import { useAccounts } from '@/features/accounts/useAccounts';
import { ownGlyph } from '@/features/categories/mark';
import { useCategories } from '@/features/categories/useCategories';
import { formatShort } from '@/lib/format';

// Grid pilihan kategori/akun: petak 4 kolom bersudut 20px, yang terpilih
// berlatar tinta. Kategori memakai tandanya (CatMark); akun memakai ikon grupnya
// dan saldonya. Grup akun dibuka rata supaya memilih akun cukup satu ketukan.
// Kategori yang punya sub membuka pil sub-nya tepat di bawah barisnya; sub yang
// punya tanda sendiri memakainya di dalam pil.
const props = withDefaults(
  defineProps<{
    items: GridItem[];
    modelValue: string;
    label: string;
    /** 3 untuk kolom sempit (dialog dua kolom) */
    columns?: 3 | 4;
    /** Keterangan kategori, mis. "sisa 393 rb"; `bad` = merah */
    hintOf?: (id: string) => { text: string; bad?: boolean } | null;
  }>(),
  { columns: 4, hintOf: undefined },
);
const emit = defineEmits<{ select: [id: string] }>();

const categories = useCategories();
const accounts = useAccounts();

const flat = computed(() =>
  props.items.flatMap((i) => (i.id.startsWith('group:') ? (i.children ?? []) : [i])),
);
const rows = computed(() => {
  const out: GridItem[][] = [];
  for (let i = 0; i < flat.value.length; i += props.columns)
    out.push(flat.value.slice(i, i + props.columns));
  return out;
});

const hasChildren = (item: GridItem) => !!item.children?.length;
const pickedChild = (item: GridItem) =>
  item.children?.find((c) => c.id === props.modelValue && c.id !== item.id);
const selected = (item: GridItem) => item.id === props.modelValue || !!pickedChild(item);
/** Induk yang pilnya terbuka; awalnya induk dari pilihan sekarang */
const open = ref<string | null>(
  flat.value.find((i) => hasChildren(i) && selected(i) && props.modelValue)?.id ?? null,
);

function tap(item: GridItem) {
  if (item.disabled) return;
  if (hasChildren(item)) open.value = open.value === item.id ? null : item.id;
  else emit('select', item.id);
}

const isCategory = (id: string) => id === '' || categories.byId.value.has(id);
const hasGlyph = (id: string) => {
  const c = categories.byId.value.get(id);
  return !!c && !!ownGlyph(c);
};
function hint(item: GridItem): { text: string; bad?: boolean } | null {
  const child = pickedChild(item);
  if (child) return { text: child.label };
  if (item.hint) return { text: item.hint };
  const account = accounts.byId.value.get(item.id);
  if (account) return { text: formatShort(account.balance) };
  return item.id ? (props.hintOf?.(item.id) ?? null) : null;
}
</script>

<template>
  <div
    :class="['grid gap-1.5 p-1.5', columns === 3 ? 'grid-cols-3' : 'grid-cols-4']"
    role="group"
    :aria-label="label"
  >
    <template v-for="(row, r) in rows" :key="r">
      <button
        v-for="item in row"
        :key="item.id"
        type="button"
        :disabled="item.disabled"
        :aria-pressed="selected(item)"
        :aria-expanded="hasChildren(item) ? open === item.id : undefined"
        :class="[
          'grid-cell flex h-[104px] min-w-0 flex-col items-center justify-center gap-[5px] rounded-[20px] px-1 text-center active:scale-95 disabled:opacity-35',
          selected(item)
            ? 'bg-foreground text-background [--coin-eye:var(--foreground)]'
            : 'bg-[var(--kb-key)] [--coin-eye:var(--kb-key)]',
          open === item.id && !selected(item) && 'ring-2 ring-inset ring-foreground',
        ]"
        @click="tap(item)"
      >
        <CatMark v-if="isCategory(item.id)" v-bind="categories.mark(item.id)" :size="36" />
        <ToneIcon
          v-else-if="accounts.byId.value.has(item.id)"
          :icon="accounts.style(item.id).icon"
          plain
          class="text-current!"
        />
        <span
          class="line-clamp-2 max-w-full break-words text-[12.5px] font-semibold leading-[1.1] tracking-[-0.015em]"
          >{{ item.label }}</span
        >
        <span
          v-if="hint(item)"
          :class="[
            'max-w-full truncate text-xs leading-[1.1]',
            !selected(item) && (hint(item)!.bad ? 'text-bad' : 'text-muted-foreground'),
          ]"
          >{{ hint(item)!.text }}</span
        >
      </button>
      <div
        v-for="item in row.filter((i) => i.id === open && hasChildren(i))"
        :key="`sub-${item.id}`"
        class="col-span-full flex flex-wrap gap-1.5 pb-1.5"
        role="group"
        :aria-label="item.label"
      >
        <button
          v-for="child in item.children"
          :key="child.id"
          type="button"
          :disabled="child.disabled"
          :aria-pressed="child.id === modelValue"
          :class="[
            'grid-cell flex h-11 max-w-full items-center gap-1.5 rounded-full pr-4 text-body font-semibold active:scale-95 disabled:opacity-35',
            hasGlyph(child.id) ? 'pl-2' : 'pl-4',
            child.id === modelValue ? 'bg-foreground text-background' : 'bg-[var(--kb-key)]',
          ]"
          @click="emit('select', child.id)"
        >
          <CatMark v-if="hasGlyph(child.id)" v-bind="categories.mark(child.id)" :size="28" />
          <span class="truncate">{{ child.label }}</span>
          <span
            v-if="child.hint"
            :class="['font-medium', child.id !== modelValue && 'text-muted-foreground']"
            >{{ child.hint }}</span
          >
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.grid-cell {
  transition: transform 100ms ease-out;
}
</style>
