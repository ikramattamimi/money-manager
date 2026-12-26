<script setup lang="ts">
import { LockKeyhole, ShieldCheck } from '@lucide/vue';
import FieldRow from '@/components/data/FieldRow.vue';
import { FIELD_INPUT } from '@/components/data/field';
import ToneIcon from '@/components/data/ToneIcon.vue';
import EmptyCard from '@/components/ios/EmptyCard.vue';
import GroupRow from '@/components/ios/GroupRow.vue';
import GroupedList from '@/components/ios/GroupedList.vue';
import IosButton from '@/components/ios/IosButton.vue';
import SettingsPage from '@/components/layout/SettingsPage.vue';
import SettingsNote from '@/components/settings/SettingsNote.vue';
import Segmented from '@/components/ios/Segmented.vue';
import { isValidPin, PIN_TIMEOUTS } from '@/features/lock/pin';
import { useLock } from '@/features/lock/useLock';

// Kode sandi (kunci PIN). PIN hanya tersimpan sebagai hash di perangkat ini;
// perangkat lain punya PIN sendiri. Face ID belum ada (catatan fitur).
definePageMeta({ layout: 'app' });
useHead({ title: 'Kode sandi' });

const lock = useLock();
const toast = useToast();
const supported = lock.supported();

const TIMEOUTS = PIN_TIMEOUTS.map((m) => ({
  value: String(m),
  label: m === 0 ? 'Langsung' : `${m} menit`,
}));
const timeout = ref(String(lock.config.value?.timeoutMin ?? 5));
watch(timeout, (value) => {
  if (lock.active.value) {
    lock.setTimeoutMin(Number(value));
    toast.show('Batas waktu kunci disimpan');
  }
});

// ---------- pasang PIN ----------
const pin = ref('');
const confirm = ref('');
const error = ref('');
const saving = ref(false);
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6);

async function enable() {
  error.value = '';
  if (!isValidPin(pin.value)) return (error.value = 'PIN harus 4 sampai 6 angka.');
  if (pin.value !== confirm.value) return (error.value = 'Kedua PIN tidak sama.');
  saving.value = true;
  try {
    await lock.enable(pin.value, Number(timeout.value));
    pin.value = confirm.value = '';
    toast.show('Kunci PIN aktif');
  } finally {
    saving.value = false;
  }
}

// ---------- matikan ----------
const current = ref('');
async function disable() {
  error.value = '';
  if (await lock.disable(current.value)) {
    current.value = '';
    toast.show('Kunci PIN dimatikan');
  } else {
    error.value = 'PIN salah.';
  }
}

const PIN_INPUT = `${FIELD_INPUT} tracking-[0.4em] placeholder:tracking-normal`;
</script>

<template>
  <SettingsPage title="Kode sandi">
    <GroupedList>
      <GroupRow
        :title="lock.active.value ? 'Kunci PIN aktif' : 'Kunci PIN mati'"
        :subtitle="
          lock.active.value
            ? 'Diminta saat app dibuka dan kembali dari latar belakang'
            : 'Minta PIN 4–6 angka setiap app dibuka'
        "
      >
        <template #icon>
          <ToneIcon
            :icon="lock.active.value ? ShieldCheck : LockKeyhole"
            :tone="lock.active.value ? 'green' : 'gray'"
            size="sm"
          />
        </template>
      </GroupRow>
      <GroupRow v-if="lock.active.value" @click="lock.lockNow()">
        <b class="text-bar font-semibold">Kunci sekarang</b>
      </GroupRow>
    </GroupedList>
    <SettingsNote>
      <template v-if="lock.active.value">
        Lupa PIN? Pilih Lupa PIN di layar kunci, lalu masuk lagi dengan kode email.
      </template>
      <template v-else>
        Supaya catatan keuangan tidak terbuka saat HP dipinjam orang. PIN hanya tersimpan (sebagai
        hash) di perangkat ini.
      </template>
    </SettingsNote>

    <EmptyCard
      v-if="!supported"
      title="Butuh koneksi aman"
      description="Kunci PIN butuh HTTPS. Buka app dari alamat resminya untuk memasang PIN."
    />

    <template v-else>
      <GroupedList label="Kunci lagi setelah di latar belakang">
        <GroupRow>
          <Segmented v-model="timeout" :options="TIMEOUTS" label="Batas waktu kunci" />
        </GroupRow>
      </GroupedList>

      <!-- Pasang PIN -->
      <form v-if="!lock.active.value" @submit.prevent="enable">
        <GroupedList label="Pasang PIN">
          <FieldRow label="PIN baru" for="pin-new">
            <input
              id="pin-new"
              :value="pin"
              type="password"
              inputmode="numeric"
              autocomplete="new-password"
              maxlength="6"
              placeholder="4–6 angka"
              :class="PIN_INPUT"
              @input="pin = digits(($event.target as HTMLInputElement).value)"
            />
          </FieldRow>
          <FieldRow label="Ulangi PIN" for="pin-confirm" :error="error">
            <input
              id="pin-confirm"
              :value="confirm"
              type="password"
              inputmode="numeric"
              autocomplete="new-password"
              maxlength="6"
              :class="PIN_INPUT"
              @input="confirm = digits(($event.target as HTMLInputElement).value)"
            />
          </FieldRow>
        </GroupedList>
        <div class="px-[18px] pb-4 pt-2.5">
          <IosButton type="submit" block :disabled="saving || pin.length < 4">Pasang PIN</IosButton>
        </div>
      </form>

      <!-- Matikan -->
      <form v-else @submit.prevent="disable">
        <GroupedList label="Matikan kunci PIN">
          <FieldRow label="PIN sekarang" for="pin-current" :error="error" :label-width="112">
            <input
              id="pin-current"
              :value="current"
              type="password"
              inputmode="numeric"
              autocomplete="current-password"
              maxlength="6"
              :class="PIN_INPUT"
              @input="current = digits(($event.target as HTMLInputElement).value)"
            />
          </FieldRow>
        </GroupedList>
        <div class="px-[18px] pb-4 pt-2.5">
          <IosButton type="submit" block variant="red" :disabled="current.length < 4"
            >Matikan kunci PIN</IosButton
          >
        </div>
      </form>
    </template>
  </SettingsPage>
</template>
