<script setup lang="ts">
import { ChevronLeft } from '@lucide/vue';

// Bar atas semua layar. HP: kembali di kiri, judul di tengah, aksi di kanan.
// Dari 768px judul 22px rata kiri dan sisanya di kanan, sejajar dengan isi.
// Slot: #title (judul dengan koin), #center (navigasi bulan menggantikan judul),
// #tabs (SubTabs; di dalam bar mulai 1024px), #aside (navigasi bulan halaman
// rincian; baris kedua di HP), #left, #right, dan default = baris di bawah bar.
const props = withDefaults(
  defineProps<{
    title?: string;
    /** Nama layar sebelumnya (mis. "Akun"); ada = tombol kembali tampil */
    back?: string;
    /** Tujuan kembali kalau tidak ada riwayat (dibuka langsung dari tautan) */
    backTo?: string;
    /** Garis tipis di bawah bar */
    line?: boolean;
  }>(),
  { title: '', back: undefined, backTo: '/', line: false },
);
const emit = defineEmits<{ back: [] }>();
const attrs = useAttrs();
const router = useRouter();

/** Bar di dalam kolom kiri (daftar akun): latarnya tidak diteruskan ke tepi layar */
const inPane = inject('in-pane', false);
/** Halaman di kolom kanan yang dibuka langsung dari kolom kiri: tanpa tombol kembali */
const { isRoot } = usePane();
const showBack = computed(() => !!props.back && !isRoot.value);

function goBack() {
  // Pemakai bisa mengganti perilaku (mis. menutup modal) dengan @back
  if (attrs.onBack) return emit('back');
  if (window.history.state?.back) router.back();
  else navigateTo(props.backTo, { replace: true });
}
</script>

<template>
  <header
    :class="[
      'sticky top-0 z-20 shrink-0 bg-background',
      // Kolom kiri punya jarak atasnya sendiri, supaya bar tidak bergeser saat digulir
      inPane
        ? 'pt-[calc(env(safe-area-inset-top,0px)+16px)] xl:pt-0'
        : 'ios-bar pt-[env(safe-area-inset-top,0px)]',
      line && 'shadow-[0_1px_0_var(--sep)]',
    ]"
  >
    <div class="relative flex h-[46px] items-center px-1 md:h-14 md:px-6 lg:h-16">
      <div
        :class="[
          'flex items-center md:min-w-0',
          $slots.center ? 'min-w-11' : 'min-w-[88px]',
          showBack ? 'md:-ml-2' : 'md:order-1',
        ]"
      >
        <button
          v-if="showBack"
          type="button"
          :aria-label="`Kembali ke ${back}`"
          class="ios-back grid size-11 place-items-center rounded-xl active:bg-fill-press active:opacity-60"
          @click="goBack"
        >
          <ChevronLeft class="size-[26px]" stroke-width="2.2" aria-hidden="true" />
        </button>
        <slot name="left" />
      </div>
      <!-- #center menggantikan judul (mis. navigasi bulan); judul tetap ada untuk pembaca layar -->
      <template v-if="$slots.center">
        <h1 class="sr-only">{{ title }}</h1>
        <slot name="center" />
      </template>
      <h1
        v-else
        :class="[
          'm-0 flex min-w-0 flex-1 items-center justify-center gap-2 text-[19px] font-bold tracking-[-0.01em] md:flex-initial md:justify-start md:gap-[9px] md:text-[22px] md:font-extrabold',
          !showBack && 'md:pl-3',
        ]"
      >
        <slot name="title"
          ><span class="truncate">{{ title }}</span></slot
        >
      </h1>
      <span class="hidden md:order-2 md:block md:flex-1" />
      <div v-if="$slots.tabs" class="hidden shrink-0 lg:order-3 lg:block"><slot name="tabs" /></div>
      <div v-if="$slots.aside" class="hidden md:order-3 md:flex"><slot name="aside" /></div>
      <div
        :class="[
          'flex items-center justify-end md:order-4 md:min-w-0',
          $slots.center ? 'min-w-11' : 'min-w-[88px]',
        ]"
      >
        <slot name="right" />
      </div>
    </div>
    <div v-if="$slots.aside" class="relative flex h-10 items-center justify-center md:hidden">
      <slot name="aside" />
    </div>
    <div v-if="$slots.tabs" class="relative md:max-w-[400px] md:px-[18px] md:pb-1.5 lg:hidden">
      <slot name="tabs" />
    </div>
    <slot />
  </header>
</template>

<style scoped>
/* Di monitor lebar latar bar diteruskan ke tepi layar */
@media (min-width: 1180px) {
  .ios-bar::before {
    content: '';
    position: absolute;
    inset: 0 -100vw;
    z-index: -1;
    background: var(--background);
  }
}
</style>
