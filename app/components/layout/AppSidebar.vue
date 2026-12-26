<script setup lang="ts">
import { APP_NAME } from '#shared/brand';
import type { Component } from 'vue';
import { LogOut, Plus } from '@lucide/vue';
import AppIcon from '@/components/base/AppIcon.vue';
import Avatar from '@/components/data/Avatar.vue';
import Segmented from '@/components/ios/Segmented.vue';
import { NAV_ITEMS, navHref } from '@/lib/navigation';
import type { ThemePreference } from '@/composables/useTheme';

// Sidebar desktop (>= 1180px): latar isian, tab aktif jadi pil tinta, tombol
// Catat transaksi merah dengan pintasan N, pilihan tema, profil.
export interface SidebarExtra {
  label: string;
  icon: Component;
  count?: number;
  /** Ada = tautan ke halaman ini; tanpa ini tombol belum aktif (fitur fase berikutnya) */
  to?: string;
}

defineProps<{
  base: string;
  active: string;
  bookName: string;
  userName: string;
  userAvatar?: string | null;
  userRole: string;
  extras?: SidebarExtra[];
  canAdd?: boolean;
}>();
const emit = defineEmits<{ add: []; logout: [] }>();

const { preference, setTheme } = useTheme();
const theme = computed({
  get: () => preference.value,
  set: (value: ThemePreference) => setTheme(value),
});
const THEMES = [
  { value: 'light', label: 'Terang' },
  { value: 'system', label: 'Sistem' },
  { value: 'dark', label: 'Gelap' },
] as const;

const NuxtLink = resolveComponent('NuxtLink');

const ITEM =
  'flex h-11 w-full shrink-0 items-center gap-3 rounded-full px-4 text-left font-medium text-foreground transition-[background-color] duration-[120ms] hover:bg-[var(--sidebar-press)] active:bg-[var(--sidebar-press)] focus-visible:outline-2 focus-visible:outline-primary-accent [&_svg]:size-5 [&_svg]:shrink-0';
</script>

<template>
  <aside
    aria-label="Navigasi utama"
    class="fixed inset-y-0 left-0 z-45 hidden w-[232px] flex-col bg-fill px-3 pb-3 pt-5 xl:flex"
  >
    <div class="flex shrink-0 items-center gap-[11px] px-1.5 pb-4">
      <AppIcon class="size-11" />
      <span class="flex min-w-0 flex-col leading-tight">
        <b class="text-xl font-extrabold leading-tight">{{ APP_NAME }}</b>
        <small class="truncate text-label text-muted-foreground">Buku {{ bookName }}</small>
      </span>
    </div>

    <button
      v-if="canAdd !== false"
      type="button"
      class="press mb-3.5 flex h-12 shrink-0 items-center gap-2.5 rounded-full bg-primary px-[18px] text-left text-bar font-bold text-primary-foreground"
      @click="emit('add')"
    >
      <Plus class="size-5" stroke-width="3" aria-hidden="true" />
      <span class="flex-1">Catat transaksi</span>
      <kbd class="font-sans text-label font-semibold">N</kbd>
    </button>

    <nav class="flex flex-1 flex-col gap-0.5 overflow-y-auto [scrollbar-width:none]">
      <NuxtLink
        v-for="item in NAV_ITEMS"
        :key="item.key"
        :to="navHref(base, item)"
        :aria-current="item.key === active ? 'page' : undefined"
        :class="[
          ITEM,
          'text-bar aria-[current=page]:bg-[var(--tab-on)] aria-[current=page]:font-bold aria-[current=page]:text-[var(--tab-on-ink)]',
        ]"
      >
        <component :is="item.icon" stroke-width="2.1" aria-hidden="true" />
        {{ item.label }}
      </NuxtLink>
      <template v-if="extras?.length">
        <div class="shrink-0 px-4 pb-1 pt-[18px] text-label font-semibold text-muted-foreground">
          Input cepat
        </div>
        <component
          :is="extra.to ? NuxtLink : 'button'"
          v-for="extra in extras"
          :key="extra.label"
          :type="extra.to ? undefined : 'button'"
          :to="extra.to"
          :class="[ITEM, 'text-row']"
        >
          <component :is="extra.icon" stroke-width="2.1" aria-hidden="true" />
          <span class="flex-1">{{ extra.label }}</span>
          <small v-if="extra.count" class="text-label text-muted-foreground">{{
            extra.count
          }}</small>
        </component>
      </template>
    </nav>

    <div class="flex shrink-0 flex-col gap-2">
      <Segmented v-model="theme" quiet :options="THEMES" label="Tema" />
      <div class="grid h-14 grid-cols-[2.75rem_1fr_auto] items-center">
        <NuxtLink
          to="/settings/profile"
          class="col-span-2 grid grid-cols-[2.75rem_1fr] items-center rounded-xl focus-visible:outline-2 focus-visible:outline-primary-accent"
          aria-label="Buka profil"
        >
          <Avatar
            :name="userName"
            :url="userAvatar"
            size="md"
            class="justify-self-center bg-foreground text-background"
          />
          <span class="flex min-w-0 flex-col leading-tight">
            <b class="truncate text-row font-bold leading-tight">{{ userName }}</b>
            <small class="truncate text-label text-muted-foreground">{{ userRole }}</small>
          </span>
        </NuxtLink>
        <button
          type="button"
          aria-label="Keluar"
          class="press press-icon grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-[var(--sidebar-press)] hover:text-foreground"
          @click="emit('logout')"
        >
          <LogOut class="size-[19px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  </aside>
</template>
