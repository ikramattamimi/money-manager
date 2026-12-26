<script setup lang="ts">
// Map bukti: kertas (foto yang diunggah atau ringkasan mutasi) dijepit di dalam
// map kuning, isinya disebut di bagian depan. Slot default = isi kertas, #behind
// = kertas kedua di belakangnya. Digambar 350 x 230 lalu diskalakan.
withDefaults(defineProps<{ title: string; note?: string; scale?: number }>(), {
  note: '',
  scale: 1,
});
</script>

<template>
  <div
    class="relative mx-auto"
    :style="{ width: `${350 * scale}px`, height: `${230 * scale}px` }"
    role="group"
    :aria-label="`Bukti: ${title}`"
  >
    <div
      class="absolute left-0 top-0 h-[230px] w-[350px] origin-top-left"
      :style="{ transform: `scale(${scale})` }"
    >
      <svg class="absolute inset-0" width="350" height="230" viewBox="0 0 350 230">
        <path
          d="M0 14a14 14 0 0 1 14-14h104a14 14 0 0 1 11 5l10 13h197a14 14 0 0 1 14 14v180H0Z"
          fill="var(--folder-back)"
        />
      </svg>
      <span
        class="absolute left-4 top-[5px] text-sm font-bold leading-tight text-[var(--folder-ink)]"
        >Bukti</span
      >
      <div v-if="$slots.behind" class="ev-paper left-[92px] top-[33px] rotate-[3.5deg]">
        <div class="size-full overflow-hidden rounded-t-[3px]"><slot name="behind" /></div>
      </div>
      <div class="ev-paper left-20 top-[29px] rotate-[-2.5deg]">
        <div class="size-full overflow-hidden rounded-t-[3px]"><slot /></div>
        <svg
          class="absolute left-[7px] top-[-14px]"
          width="22"
          height="50"
          viewBox="0 0 22 50"
          aria-hidden="true"
        >
          <path
            d="M6 14V36a5 5 0 0 0 10 0V10a7 7 0 0 0-14 0V38"
            transform="translate(1.5 1)"
            fill="none"
            stroke="var(--paper-ink)"
            stroke-width="2.6"
            stroke-linecap="round"
          />
        </svg>
      </div>
      <svg class="absolute inset-0" width="350" height="230" viewBox="0 0 350 230">
        <path d="M0 180H350V214a16 16 0 0 1-16 16H16a16 16 0 0 1-16-16Z" fill="var(--folder)" />
      </svg>
      <div
        class="absolute inset-x-[18px] top-[186px] flex h-[38px] items-center justify-between gap-3 text-body text-[var(--folder-ink)]"
      >
        <b class="shrink-0 font-bold">{{ title }}</b>
        <span class="truncate">{{ note }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ev-paper {
  position: absolute;
  width: 194px;
  height: 164px;
  border-radius: 3px 3px 0 0;
  background: var(--paper);
  color: var(--paper-ink);
  box-shadow: var(--paper-shadow);
}
</style>
