<script setup lang="ts">
import { formatMove } from '@/features/accounts/view';

// Alert gaya iOS saat Simpan mengubah saldo: selisih dicatat sebagai koreksi
// (tidak masuk statistik) atau sebagai pemasukan/pengeluaran biasa.
// Di-teleport ke body supaya tampil di atas dialog/halaman form. Hanya ada di
// DOM saat terbuka: lembar lain mengabaikan Esc selama ada alertdialog.
const open = defineModel<boolean>('open', { required: true });
const props = defineProps<{ diff: number }>();
const emit = defineEmits<{ choose: [asTransaction: boolean] }>();

const kind = computed(() => (props.diff > 0 ? 'pemasukan' : 'pengeluaran'));

function choose(asTransaction: boolean) {
  open.value = false;
  emit('choose', asTransaction);
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') open.value = false;
}
watch(open, (value) => {
  if (value) document.addEventListener('keydown', onKey);
  else document.removeEventListener('keydown', onKey);
});
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
</script>

<template>
  <Teleport to="body">
    <template v-if="open">
      <div class="scrim fixed inset-0 z-[70] bg-scrim" aria-hidden="true" @click="open = false" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adjust-choice-title"
        aria-describedby="adjust-choice-desc"
        class="alert fixed left-1/2 top-1/2 z-[75] w-[min(300px,calc(100%-32px))] overflow-hidden rounded-[24px] bg-background text-center shadow-float"
      >
        <div class="px-4 pb-4 pt-5">
          <h2 id="adjust-choice-title" class="m-0 text-[19px] font-extrabold leading-tight">
            Saldo berubah {{ formatMove(diff) }}
          </h2>
          <p id="adjust-choice-desc" class="mb-0 mt-1.5 text-body text-muted-foreground">
            Catat selisihnya sebagai {{ kind }} di statistik, atau hanya sebagai koreksi saldo?
          </p>
        </div>
        <div class="flex flex-col border-t border-sep text-bar">
          <button type="button" class="h-12 font-bold active:bg-fill-press" @click="choose(true)">
            Catat sebagai {{ kind }}
          </button>
          <button
            type="button"
            class="h-12 border-t border-sep font-semibold active:bg-fill-press"
            @click="choose(false)"
          >
            Koreksi saldo saja
          </button>
          <button
            type="button"
            class="h-12 border-t border-sep text-muted-foreground active:bg-fill-press"
            @click="open = false"
          >
            Batal
          </button>
        </div>
      </div>
    </template>
  </Teleport>
</template>

<style scoped>
.scrim {
  animation: adjust-fade 200ms var(--ease-out);
}
.alert {
  transform: translate(-50%, -50%);
  animation: adjust-in 220ms var(--ease-out);
}
@keyframes adjust-in {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(1.08);
  }
}
@keyframes adjust-fade {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .alert {
    animation: adjust-fade 180ms ease-out;
  }
}
</style>
