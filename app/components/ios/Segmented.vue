<script setup lang="ts" generic="T extends string">
// Segmented control iOS (mockup .seg): wadah isian, pilihan aktif jadi
// "pil" putih berbayang. `animated` = pil itu bergeser 250ms (dipakai di
// kontrol yang jarang disentuh, mis. sumber impor); default tanpa animasi.
const props = withDefaults(
  defineProps<{
    options: readonly { value: T; label: string }[];
    label: string;
    animated?: boolean;
  }>(),
  { animated: false },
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
    class="relative flex rounded-[9px] bg-fill p-0.5"
  >
    <span
      v-if="animated"
      ref="pill"
      :class="[
        'seg-pill pointer-events-none absolute left-0 top-0.5 z-0 h-[30px] rounded-[7px] bg-[var(--seg-on)] shadow-[var(--shadow-seg)]',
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
        'h-[30px] min-w-0 flex-1 truncate rounded-[7px] px-1 text-center text-label font-semibold',
        animated
          ? 'relative z-10'
          : 'aria-pressed:bg-[var(--seg-on)] aria-pressed:shadow-[var(--shadow-seg)]',
      ]"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped>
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
