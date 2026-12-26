<script setup lang="ts">
import { Tag, Trash2, Wallet, X } from '@lucide/vue';
import Overlay from '@/components/base/Overlay.vue';
import GridPicker from '@/components/data/GridPicker.vue';
import IconButton from '@/components/ios/IconButton.vue';
import type { Transaction } from '@/features/transactions/api';
import {
  useBulkTransactions,
  useTxSelection,
  type BulkPatch,
} from '@/features/transactions/useBulk';
import { usePickerItems } from '@/features/transactions/usePickerItems';

// Bilah aksi massal di daftar transaksi: ubah kategori, ubah akun, hapus.
// Menempel di atas tab bar (HP) atau di bawah daftar (layar lebar).
const props = defineProps<{ list: Transaction[] }>();

const selection = useTxSelection();
const bulk = useBulkTransactions();
const pickerItems = usePickerItems();
const toast = useToast();

const chosen = computed(() => props.list.filter((t) => selection.has(t.id)));
const allSelected = computed(
  () => !!props.list.length && props.list.every((t) => selection.has(t.id)),
);
function toggleAll() {
  selection.selected.value = allSelected.value ? [] : props.list.map((t) => t.id);
}

// ---------- pilihan kategori / akun ----------
const picker = ref<'category' | 'account' | null>(null);
const open = computed({
  get: () => picker.value !== null,
  set: (v) => !v && (picker.value = null),
});
/** Kategori pemasukan dan pengeluaran berbeda: pakai jenis yang paling banyak dipilih */
const kind = computed<'income' | 'expense'>(() => {
  const income = chosen.value.filter((t) => t.type === 'income' && !t.is_adjustment).length;
  const expense = chosen.value.filter((t) => t.type === 'expense' && !t.is_adjustment).length;
  return income > expense ? 'income' : 'expense';
});
const items = computed(() =>
  picker.value === 'category' ? pickerItems.categoryItems(kind.value) : pickerItems.accountItems(),
);

function apply(patch: BulkPatch, list: Transaction[]) {
  bulk.update.mutate({ list, patch }, { onSuccess: () => selection.stop() });
}
function choose(id: string) {
  const which = picker.value;
  picker.value = null;
  if (which === 'category') {
    const list = chosen.value.filter((t) => t.type === kind.value);
    const other = chosen.value.length - list.length;
    if (other) toast.show(`${other} transaksi lain jenis/transfer tidak diubah kategorinya`);
    apply({ category_id: id || null }, list);
  } else if (which === 'account') {
    apply({ account_id: id }, chosen.value);
  }
}

// Hapus dua langkah supaya tidak terhapus tidak sengaja (ada Urungkan juga)
const confirmDelete = ref(false);
watch(chosen, () => (confirmDelete.value = false));
function remove() {
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  bulk.remove.mutate(chosen.value, { onSuccess: () => selection.stop() });
}
const busy = computed(() => bulk.update.isPending.value || bulk.remove.isPending.value);

const actions = computed(() => [
  {
    label: 'Kategori',
    icon: Tag,
    cls: 'bg-[var(--kb-key)]',
    run: () => (picker.value = 'category'),
  },
  { label: 'Akun', icon: Wallet, cls: 'bg-[var(--kb-key)]', run: () => (picker.value = 'account') },
  {
    label: confirmDelete.value ? 'Yakin?' : 'Hapus',
    icon: Trash2,
    cls: confirmDelete.value ? 'bg-primary text-primary-foreground' : 'bg-bad-soft text-bad',
    run: remove,
  },
]);
</script>

<template>
  <div
    class="sticky bottom-[calc(env(safe-area-inset-bottom,0px)+90px)] z-10 mx-3 mt-4 flex max-w-[560px] flex-col gap-1.5 rounded-[26px] bg-[var(--kb-bg)] p-2.5 shadow-float md:mx-auto md:w-full xl:bottom-4"
    role="toolbar"
    aria-label="Aksi untuk transaksi terpilih"
  >
    <div class="flex items-center pl-2.5">
      <b class="min-w-0 flex-1 truncate text-bar font-bold" aria-live="polite"
        >{{ chosen.length }} dipilih</b
      >
      <button
        type="button"
        class="h-11 px-3 text-body font-bold active:opacity-50"
        @click="toggleAll"
      >
        {{ allSelected ? 'Batal semua' : 'Pilih semua' }}
      </button>
      <IconButton label="Selesai memilih" @click="selection.stop()">
        <X aria-hidden="true" />
      </IconButton>
    </div>
    <div class="grid grid-cols-3 gap-2">
      <button
        v-for="a in actions"
        :key="a.label"
        type="button"
        :disabled="!chosen.length || busy"
        :class="[
          'bulk-btn flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full text-body font-bold active:scale-[0.97] disabled:opacity-40',
          a.cls,
        ]"
        @click="a.run"
      >
        <component
          :is="a.icon"
          class="size-[18px] shrink-0"
          stroke-width="2.2"
          aria-hidden="true"
        />
        <span class="truncate">{{ a.label }}</span>
      </button>
    </div>

    <!-- Di luar bilah: z-index bilah lebih rendah dari bar atas dan tab bar -->
    <Teleport to="body">
      <Overlay v-model:open="open" labelledby="bulk-picker-title">
        <div class="flex flex-col gap-3">
          <div class="flex items-center gap-2">
            <h2 id="bulk-picker-title" class="m-0 flex-1 text-[19px] font-extrabold leading-tight">
              {{
                picker === 'category'
                  ? `Kategori ${kind === 'income' ? 'pemasukan' : 'pengeluaran'}`
                  : 'Akun'
              }}
              untuk {{ chosen.length }} transaksi
            </h2>
            <IconButton label="Tutup" @click="picker = null"><X aria-hidden="true" /></IconButton>
          </div>
          <div class="max-h-[55dvh] overflow-y-auto overscroll-contain rounded-[10px]" data-no-drag>
            <GridPicker
              v-if="picker"
              :key="picker + kind"
              :items="items"
              model-value="__none__"
              :label="picker === 'category' ? 'Pilih kategori' : 'Pilih akun'"
              @select="choose"
            />
          </div>
        </div>
      </Overlay>
    </Teleport>
  </div>
</template>

<style scoped>
.bulk-btn {
  transition: transform 120ms var(--ease-out);
}
</style>
