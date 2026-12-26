<script setup lang="ts">
import NavBar from '@/components/ios/NavBar.vue';

// Kerangka halaman pengaturan. HP: selebar layar dengan tombol kembali ke
// Lainnya. Mulai 768px halaman ini ada di kolom kanan (menu Lainnya atau daftar
// akun menetap di kiri, lihat layouts/app.vue), jadi tombol kembali ke Lainnya
// tidak perlu; halaman yang lebih dalam (mis. satu buku) tetap punya tombolnya.
const props = withDefaults(defineProps<{ title: string; back?: string; backTo?: string }>(), {
  back: 'Lainnya',
  backTo: '/more',
});
const { md } = useBreakpoint();
const back = computed(() => (md.value && props.backTo === '/more' ? undefined : props.back));
</script>

<template>
  <div class="page-bleed">
    <NavBar :title="title" :back="back" :back-to="backTo" line>
      <template v-if="$slots.right" #right><slot name="right" /></template>
      <slot name="bar" />
    </NavBar>
    <div class="settings-body pb-8 md:max-w-[640px] md:px-[18px]"><slot /></div>
  </div>
</template>
