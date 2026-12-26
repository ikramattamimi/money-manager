<script setup lang="ts">
import GroupedList from '@/components/ios/GroupedList.vue';
import { isAppleTouch, type AppIconChoice } from '@/composables/useAppIcon';
import type { ThemePreference } from '@/composables/useTheme';
import ThemePreview from './ThemePreview.vue';

// Isi Gaya & warna: Terang, Gelap, atau ikut sistem (useTheme, per perangkat,
// langsung berlaku). Di iPhone dan iPad juga ikon layar utama (useAppIcon),
// dipakai saat app ditambahkan lagi. Pilihan aktif bercincin ganda.
const { preference, setTheme } = useTheme();
const OPTIONS = [
  { value: 'light', label: 'Terang', art: ['light'] },
  { value: 'dark', label: 'Gelap', art: ['dark'] },
  { value: 'system', label: 'Sistem', art: ['light', 'dark'] },
] as const satisfies readonly {
  value: ThemePreference;
  label: string;
  art: readonly ('light' | 'dark')[];
}[];

const { choice, setIcon } = useAppIcon();
const appleTouch = isAppleTouch();
const ICONS = [
  { value: 'light', label: 'Terang', src: '/icons/apple-touch-icon-180x180.png' },
  { value: 'dark', label: 'Gelap', src: '/icons/apple-touch-icon-gelap-180x180.png' },
] as const satisfies readonly { value: AppIconChoice; label: string; src: string }[];
</script>

<template>
  <div class="pb-8 md:max-w-[418px] md:px-3.5 md:pt-2">
    <GroupedList label="Tampilan">
      <div
        class="flex justify-between gap-3 px-[26px] pb-2 pt-3.5 max-[359px]:px-3"
        role="radiogroup"
        aria-label="Tampilan"
      >
        <button
          v-for="o in OPTIONS"
          :key="o.value"
          type="button"
          role="radio"
          :aria-checked="preference === o.value"
          class="group flex flex-col items-center gap-2.5 text-bar font-medium aria-checked:font-extrabold"
          @click="setTheme(o.value)"
        >
          <span
            class="art relative overflow-hidden rounded-[18px] shadow-[0_0_0_1px_var(--border)] group-aria-checked:shadow-[0_0_0_3px_var(--background),0_0_0_6px_var(--foreground)]"
          >
            <ThemePreview
              v-for="(theme, i) in o.art"
              :key="theme"
              :theme="theme"
              :class="i && 'art-half absolute inset-0'"
            />
          </span>
          {{ o.label }}
        </button>
      </div>
      <p class="m-0 px-[18px] pb-4 pt-3.5 text-body leading-[1.4] text-muted-foreground">
        Sistem mengikuti mode terang atau gelap perangkat. Pilihan ini hanya untuk perangkat ini.
      </p>
    </GroupedList>

    <GroupedList v-if="appleTouch" label="Ikon app">
      <div class="flex gap-[30px] px-[26px] pb-2 pt-3" role="radiogroup" aria-label="Ikon app">
        <button
          v-for="i in ICONS"
          :key="i.value"
          type="button"
          role="radio"
          :aria-checked="choice === i.value"
          class="group flex flex-col items-center gap-2.5 text-bar font-medium aria-checked:font-extrabold"
          @click="setIcon(i.value)"
        >
          <img
            :src="i.src"
            alt=""
            width="96"
            height="96"
            class="art size-24 rounded-[24px] shadow-[0_0_0_1px_var(--border)] group-aria-checked:shadow-[0_0_0_3px_var(--background),0_0_0_6px_var(--foreground)]"
          />
          {{ i.label }}
        </button>
      </div>
      <p class="m-0 px-[18px] py-3.5 text-body leading-[1.4] text-muted-foreground">
        Dipakai saat app ditambahkan ke layar utama. Untuk mengganti ikon yang sudah terpasang,
        hapus app dari layar utama, lalu tambahkan lagi.
      </p>
    </GroupedList>
  </div>
</template>

<style scoped>
.art {
  transition:
    transform 160ms var(--ease-out),
    box-shadow 160ms var(--ease-out);
}
button:active .art {
  transform: scale(0.97);
}
/* Sistem: separuh terang, separuh gelap, terbelah diagonal */
.art-half {
  clip-path: polygon(100% 0, 100% 100%, 0 100%);
}
</style>
