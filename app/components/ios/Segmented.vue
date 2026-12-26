<script setup lang="ts" generic="T extends string">
// Segmented control: wadah isian, pilihan aktif jadi pil tinta. `quiet` = pil
// sewarna kartu (pilihan sampingan, mis. tema di sidebar). `animated` = pil
// bergeser 250ms (dipakai di kontrol yang jarang disentuh, mis. sumber impor);
// default tanpa animasi.
const props = withDefaults(
  defineProps<{
    options: readonly { value: T; label: string }[];
    label: string;
    animated?: boolean;
    quiet?: boolean;
  }>(),
  { animated: false, quiet: false },
);
const model = defineModel<T>({ required: true });

const track = ref<HTMLElement>();
const pill = ref<HTMLElement>();
const ready = ref(false);
let observer: ResizeObserver | undefined;

/** Taruh pil tepat di atas pilihan aktif */
function place() {
  const el = track.value;
  const p = pill.value;
  if (!el || !p) return;
  const active = el.querySelector<HTMLElement>('button[aria-pressed="true"]');
  if (!active) return;
  p.style.width = `${active.offsetWidth}px`;
  p.style.transform = `translateX(${active.offsetLeft}px)`;
}

onMounted(() => {
  nextTick(() => {
    place();
    // setTimeout, bukan rAF: rAF tidak jalan di tab background
    setTimeout(() => (ready.value = true), 60);
  });
  if (typeof ResizeObserver !== 'undefined' && track.value) {
    observer = new ResizeObserver(() => {
      if (ready.value) place();
    });
    observer.observe(track.value);
  }
});
onBeforeUnmount(() => observer?.disconnect());

watch(model, () => nextTick(place));
watch(
  () => props.options,
  () => nextTick(place),
  { deep: true },
);
</script>

<template>
  <div
    ref="track"
    role="group"
    :aria-label="label"
    :class="[
      'relative flex rounded-full p-[3px]',
      quiet ? 'seg-quiet bg-fill-2 [--seg-h:32px]' : 'bg-fill [--seg-h:36px]',
    ]"
  >
    <span
      v-if="animated"
      ref="pill"
      :class="[
        'seg-pill pointer-events-none absolute left-0 top-[3px] z-0 h-[var(--seg-h)] rounded-full bg-[var(--seg-on)]',
        ready && 'seg-anim',
      ]"
      aria-hidden="true"
    />
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      :aria-pressed="model === o.value"
      :class="[
        quiet ? 'text-label' : 'text-body',
        'h-[var(--seg-h)] min-w-0 flex-1 truncate rounded-full px-1 text-center font-medium text-muted-foreground aria-pressed:font-bold aria-pressed:text-[var(--seg-ink)]',
        animated ? 'relative z-10' : 'aria-pressed:bg-[var(--seg-on)]',
      ]"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped>
.seg-quiet {
  --seg-on: var(--kb-key);
  --seg-ink: var(--foreground);
}
.seg-pill {
  transition: none;
}
.seg-pill.seg-anim {
  transition:
    transform 250ms var(--ease-out),
    width 250ms var(--ease-out);
}
@media (prefers-reduced-motion: reduce) {
  .seg-pill.seg-anim {
    transition: none;
  }
}
</style>
