<script setup lang="ts">
import { Copy, Hand, Mic, Smartphone } from '@lucide/vue';
import ToneIcon from '@/components/data/ToneIcon.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';

// Pintasan iOS: Siri, Ketuk Belakang, dan tombol layar utama membuka
// /add?text=... sehingga satu kalimat langsung jadi isian catat transaksi.
definePageMeta({ layout: 'app' });
useHead({ title: 'Pintasan iOS' });

const toast = useToast();
const origin = import.meta.client ? window.location.origin : '';
const url = `${origin}/add?text=`;

async function copy() {
  try {
    await navigator.clipboard.writeText(url);
    toast.show('Alamat disalin');
  } catch {
    // Clipboard hanya ada di HTTPS; di alamat lokal pilih teksnya manual
    toast.show('Tidak bisa menyalin otomatis. Tekan lama alamatnya untuk menyalin.');
  }
}

const STEPS = [
  'Buka app Pintasan (Shortcuts), ketuk + untuk pintasan baru.',
  'Tambah tindakan "Dikte Teks" (untuk Siri) atau "Minta Input" jenis Teks (untuk mengetik).',
  'Tambah tindakan "URL", tempel alamat di bawah, lalu sisipkan variabel hasil Dikte Teks / Input di ujungnya.',
  'Tambah tindakan "Buka URL".',
  'Beri nama "Catat pengeluaran". Nama ini juga jadi perintah Siri.',
];
const WAYS = [
  {
    icon: Mic,
    tone: 'purple',
    title: 'Siri',
    text: '"Hai Siri, catat pengeluaran", lalu ucapkan transaksinya.',
  },
  {
    icon: Hand,
    tone: 'green',
    title: 'Ketuk belakang',
    text: 'Pengaturan → Aksesibilitas → Sentuh → Ketuk Belakang → Ketuk Dua Kali → "Catat pengeluaran".',
  },
  {
    icon: Smartphone,
    tone: 'blue',
    title: 'Layar utama',
    text: 'Di app Pintasan, tekan lama pintasannya → Bagikan → Tambah ke Layar Utama.',
  },
] as const;
</script>

<template>
  <SettingsPage title="Pintasan iOS">
    <SettingsNote>
      Ucapkan atau ketik satu kalimat seperti "kopi 25 ribu gopay", lalu app terbuka dengan nominal,
      akun, dan kategori sudah terisi. Tinggal ketuk Simpan.
    </SettingsNote>

    <GroupedList label="1. Buat pintasan">
      <GroupRow v-for="(step, i) in STEPS" :key="step">
        <template #icon>
          <span
            class="grid size-[26px] shrink-0 place-items-center rounded-full bg-fill text-label font-bold"
            aria-hidden="true"
            >{{ i + 1 }}</span
          >
        </template>
        <span class="py-0.5 text-body leading-[1.4]">{{ step }}</span>
      </GroupRow>
    </GroupedList>

    <GroupedList label="Alamat untuk tindakan URL">
      <GroupRow>
        <code class="select-all break-all font-mono text-meta">{{ url }}</code>
      </GroupRow>
    </GroupedList>
    <div class="flex flex-wrap gap-2 px-[18px] pb-4 pt-2.5">
      <IosButton variant="soft" class="flex-1" @click="copy"
        ><Copy aria-hidden="true" />Salin alamat</IosButton
      >
      <IosButton variant="gray" class="flex-1" to="/add?text=kopi 25rb">Coba "kopi 25rb"</IosButton>
    </div>

    <GroupedList label="2. Pilih cara membukanya">
      <GroupRow v-for="w in WAYS" :key="w.title">
        <template #icon><ToneIcon :icon="w.icon" :tone="w.tone" size="sm" /></template>
        <b class="text-bar font-semibold">{{ w.title }}</b>
        <span class="pb-0.5 text-label leading-[1.4] text-muted-foreground">{{ w.text }}</span>
      </GroupRow>
    </GroupedList>

    <SettingsNote>
      iOS membuka alamat dari Pintasan di Safari, bukan di app yang dipasang ke layar utama.
      Pastikan kamu sudah masuk di Safari juga.
    </SettingsNote>
  </SettingsPage>
</template>
