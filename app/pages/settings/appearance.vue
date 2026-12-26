<script setup lang="ts">
import { Check, Monitor, Moon, Sun } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import NavBar from '@/components/ios/NavBar.vue';
import { isAppleTouch, type AppIconChoice } from '@/composables/useAppIcon';
import type { ThemePreference } from '@/composables/useTheme';

// Gaya & warna: Terang, Gelap, atau ikut sistem. Disimpan per perangkat
// (useTheme), langsung berlaku tanpa memuat ulang. Di iPhone dan iPad juga
// pilihan ikon layar utama (useAppIcon), dipakai saat app ditambahkan lagi.
definePageMeta({ layout: 'app' });
useHead({ title: 'Gaya & warna' });

const { preference, setTheme } = useTheme();
const OPTIONS = [
  { value: 'light', label: 'Terang', icon: Sun, tone: 'amber' },
  { value: 'dark', label: 'Gelap', icon: Moon, tone: 'indigo' },
  {
    value: 'system',
    label: 'Sistem',
    icon: Monitor,
    tone: 'gray',
    hint: 'Ikut pengaturan tampilan HP',
  },
] as const satisfies readonly {
  value: ThemePreference;
  label: string;
  icon: unknown;
  tone: string;
  hint?: string;
}[];

const { choice, setIcon } = useAppIcon();
const appleTouch = isAppleTouch();
const ICONS = [
  { value: 'light', label: 'Terang', src: '/icons/apple-touch-icon-180x180.png' },
  { value: 'dark', label: 'Gelap', src: '/icons/apple-touch-icon-gelap-180x180.png' },
] as const satisfies readonly { value: AppIconChoice; label: string; src: string }[];
</script>

<template>
  <div
    class="-mx-3 -mt-[calc(env(safe-area-inset-top,0px)+8px)] md:mx-auto md:mt-0 md:max-w-[680px] md:flow-root md:overflow-clip md:rounded-2xl"
  >
    <NavBar title="Gaya & warna" back="Lainnya" back-to="/more" line />

    <div class="pb-8">
      <GroupedList label="Tampilan" role="radiogroup" aria-label="Tema">
        <GroupRow
          v-for="o in OPTIONS"
          :key="o.value"
          :title="o.label"
          :subtitle="'hint' in o ? o.hint : undefined"
          role="radio"
          :aria-checked="preference === o.value"
          @click="setTheme(o.value)"
        >
          <template #icon><ToneIcon :icon="o.icon" :tone="o.tone" size="sm" solid /></template>
          <template #end>
            <Check
              v-if="preference === o.value"
              class="size-5 text-primary-accent"
              stroke-width="2.6"
              aria-hidden="true"
            />
          </template>
        </GroupRow>
      </GroupedList>
      <p class="mx-4 mt-2 text-meta leading-[1.45] text-muted-foreground">
        Pilihan ini hanya untuk perangkat ini. Sistem mengikuti mode terang/gelap HP dan ikut
        berganti otomatis.
      </p>

      <template v-if="appleTouch">
        <GroupedList label="Ikon layar utama" role="radiogroup" aria-label="Ikon layar utama">
          <GroupRow
            v-for="i in ICONS"
            :key="i.value"
            :title="i.label"
            role="radio"
            :aria-checked="choice === i.value"
            @click="setIcon(i.value)"
          >
            <template #icon
              ><img :src="i.src" alt="" class="size-[30px] rounded-[7px] ring-1 ring-border"
            /></template>
            <template #end>
              <Check
                v-if="choice === i.value"
                class="size-5 text-primary-accent"
                stroke-width="2.6"
                aria-hidden="true"
              />
            </template>
          </GroupRow>
        </GroupedList>
        <p class="mx-4 mt-2 text-meta leading-[1.45] text-muted-foreground">
          Berlaku saat app ditambahkan ke layar utama. Buka Duitektif di Safari, pilih ikonnya di
          halaman ini, lalu ketuk Bagikan dan Tambah ke Layar Utama. Ikon lama dihapus dulu.
        </p>
      </template>
    </div>
  </div>
</template>
