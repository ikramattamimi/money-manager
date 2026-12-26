<script setup lang="ts">
import { APP_NAME } from '#shared/brand';
import { Camera, ChevronLeft, CircleAlert, Eye, EyeOff, Type, Users } from '@lucide/vue';
import HatBrim from '@/components/base/HatBrim.vue';
import IosButton from '@/components/ios/IosButton.vue';
import Segmented from '@/components/ios/Segmented.vue';
import { OTP_LENGTH, authApi } from '@/features/auth/api';
import { loginStage } from '@/features/auth/loginStage';
import { safeNext } from '@/features/auth/redirect';

// Masuk dengan kode OTP email, atau email + kata sandi kalau sudah diatur di
// Profil. Kode email selalu bisa dipakai (juga untuk lupa kata sandi).
// Topi besar dengan koin sebanyak di ikon app, judul, lalu isian pil dan tombol.
// Mendatar: dua sisi, topi dan keterangan fitur di kiri, isian di kanan.
const FEATURES = [
  { icon: Type, text: 'Catat cepat: ketik "kopi 25rb gopay", langsung tersimpan' },
  { icon: Camera, text: 'Impor mutasi bank dari PDF dan baca foto struk' },
  { icon: Users, text: 'Buku bersama keluarga atau pasangan' },
];
useHead({ title: 'Masuk' });

const route = useRoute();
const RESEND_SECONDS = 60;

const step = ref<'email' | 'code'>('email');
const email = ref('');
const code = ref('');
const pending = ref(false);
const error = ref('');
const resendIn = ref(0);
const codeInput = ref<HTMLInputElement>();
const emailInput = ref<HTMLInputElement>();
const codeFocused = ref(false);

let timer: ReturnType<typeof setInterval> | undefined;
onBeforeUnmount(() => clearInterval(timer));
onMounted(() => emailInput.value?.focus({ preventScroll: true }));

function startCooldown() {
  resendIn.value = RESEND_SECONDS;
  clearInterval(timer);
  timer = setInterval(() => {
    resendIn.value -= 1;
    if (resendIn.value <= 0) clearInterval(timer);
  }, 1000);
}

async function sendCode() {
  if (pending.value) return;
  error.value = '';
  pending.value = true;
  try {
    await authApi.sendOtp(email.value);
    step.value = 'code';
    code.value = '';
    startCooldown();
    await nextTick();
    codeInput.value?.focus();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    pending.value = false;
  }
}

async function verify() {
  if (pending.value || code.value.length !== OTP_LENGTH) return;
  error.value = '';
  pending.value = true;
  try {
    await authApi.verifyOtp(email.value, code.value);
    await navigateTo(safeNext(route.query.next), { replace: true });
  } catch (e) {
    error.value = (e as Error).message;
    code.value = '';
    codeInput.value?.focus();
  } finally {
    pending.value = false;
  }
}

function onCodeInput(event: Event) {
  // Kode dari saran keyboard iOS kadang berisi spasi; ambil angkanya saja
  const digits = (event.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, OTP_LENGTH);
  code.value = digits;
  if (digits.length === OTP_LENGTH) verify();
}

async function changeEmail() {
  step.value = 'email';
  error.value = '';
  code.value = '';
  await nextTick();
  emailInput.value?.focus();
}

// ---------- masuk dengan kata sandi (opsional, diatur di Profil) ----------
const MODES = [
  { value: 'code', label: 'Kode email' },
  { value: 'password', label: 'Kata sandi' },
] as const;
const mode = ref<(typeof MODES)[number]['value']>('code');
const password = ref('');
const showPassword = ref(false);
watch(mode, () => (error.value = ''));

async function signInPassword() {
  if (pending.value || !email.value || !password.value) return;
  error.value = '';
  pending.value = true;
  try {
    await authApi.signInWithPassword(email.value, password.value);
    await navigateTo(safeNext(route.query.next), { replace: true });
  } catch (e) {
    error.value = (e as Error).message;
    password.value = '';
  } finally {
    pending.value = false;
  }
}

// ---------- ukuran topi ----------
const { md, lg } = useBreakpoint();
const screen = ref({ width: window.innerWidth, height: window.innerHeight });
function measure() {
  // Layar sentuh: keyboard dan bar alamat mengubah tinggi saja, topi diam
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && window.innerWidth === screen.value.width) return;
  screen.value = { width: window.innerWidth, height: window.innerHeight };
}
onMounted(() => window.addEventListener('resize', measure));
onBeforeUnmount(() => window.removeEventListener('resize', measure));
const stage = computed(() =>
  loginStage(
    lg.value ? 'landscape' : md.value ? 'portrait' : 'phone',
    screen.value.width,
    screen.value.height,
  ),
);

/** Sel kode yang sedang diisi (untuk kursor) */
const activeCell = computed(() => Math.min(code.value.length, OTP_LENGTH - 1));
</script>

<template>
  <main
    class="relative min-h-dvh overflow-x-clip bg-background pb-[calc(env(safe-area-inset-bottom,0px)+24px)] lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12"
    :style="lg ? { paddingLeft: `${stage.left}px`, paddingRight: `${stage.side}px` } : undefined"
  >
    <HatBrim
      :width="screen.width"
      :height="stage.titleTop"
      :right="stage.hat.right"
      :y="stage.hat.y"
      :size="stage.hat.size"
      :brim="stage.hat.brim"
      :visible="1"
    />
    <section
      class="relative px-4 text-center lg:px-0 lg:text-left"
      :style="{ paddingTop: `${stage.titleTop}px` }"
    >
      <h1
        class="m-0 text-[46px] font-extrabold leading-[1.1] tracking-[-0.03em] md:text-[72px] md:leading-[1.05] md:tracking-[-0.035em]"
      >
        {{ APP_NAME }}
      </h1>
      <p class="m-0 mt-[3px] text-bar text-muted-foreground md:mt-1.5 md:text-xl">
        Catat keuangan tanpa ribet input manual.
      </p>
      <ul class="m-0 mt-[22px] hidden list-none flex-col p-0 lg:flex">
        <li
          v-for="f in FEATURES"
          :key="f.text"
          class="flex min-h-[46px] items-center gap-3.5 py-1 text-lg font-medium leading-snug"
        >
          <component
            :is="f.icon"
            class="size-[22px] shrink-0"
            stroke-width="2.1"
            aria-hidden="true"
          />
          {{ f.text }}
        </li>
      </ul>
    </section>

    <section
      class="relative mx-auto mt-6 w-full max-w-[440px] px-6 md:mt-10 md:px-0 lg:mt-0 lg:max-w-none"
      :style="lg ? { paddingTop: `${stage.formTop}px` } : undefined"
    >
      <Transition name="step" mode="out-in">
        <!-- Langkah 1: email -->
        <form
          v-if="step === 'email'"
          key="email"
          class="flex flex-col"
          @submit.prevent="mode === 'code' ? sendCode() : signInPassword()"
        >
          <Segmented v-model="mode" :options="MODES" label="Cara masuk" />
          <label class="mt-3.5 block md:mt-4">
            <span class="sr-only">Email</span>
            <input
              ref="emailInput"
              v-model="email"
              type="email"
              name="email"
              inputmode="email"
              autocomplete="email"
              autocapitalize="off"
              spellcheck="false"
              required
              placeholder="nama@email.com"
              class="h-[54px] w-full rounded-full border-2 border-muted-foreground bg-transparent px-[22px] text-lg outline-none placeholder:text-muted-foreground focus:border-foreground md:h-14"
            />
          </label>
          <label v-if="mode === 'password'" class="relative mt-3 block">
            <span class="sr-only">Kata sandi</span>
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              name="password"
              autocomplete="current-password"
              required
              placeholder="Kata sandi"
              class="h-[54px] w-full rounded-full border-2 border-muted-foreground bg-transparent px-[22px] text-lg outline-none placeholder:text-muted-foreground focus:border-foreground md:h-14 pr-14!"
            />
            <button
              type="button"
              class="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground active:opacity-50"
              :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
              @click="showPassword = !showPassword"
            >
              <component :is="showPassword ? EyeOff : Eye" class="size-5" aria-hidden="true" />
            </button>
          </label>
          <IosButton
            type="submit"
            block
            class="mt-3 h-[54px]! text-lg! md:h-14!"
            :disabled="pending || !email || (mode === 'password' && !password)"
          >
            <template v-if="mode === 'code'">{{
              pending ? 'Mengirim kode…' : 'Kirim kode'
            }}</template>
            <template v-else>{{ pending ? 'Memeriksa…' : 'Masuk' }}</template>
          </IosButton>
          <p class="m-0 mt-4 text-center text-body leading-[1.4] text-muted-foreground md:text-row">
            <template v-if="mode === 'password'"
              >Kata sandi diatur di Profil setelah masuk dengan kode email. Lupa kata sandi? Pakai
              Kode email.</template
            >
            <template v-else
              >Kami kirim kode {{ OTP_LENGTH }} digit ke emailmu. Kode ini untuk masuk atau membuat
              akun baru.</template
            >
          </p>
        </form>

        <!-- Langkah 2: kode -->
        <form v-else key="code" class="flex flex-col" @submit.prevent="verify">
          <h2 class="m-0 text-center text-[21px] font-extrabold">Masukkan kode</h2>
          <p
            class="m-0 mb-4 mt-1 text-center text-body leading-[1.4] text-muted-foreground md:text-row"
          >
            Dikirim ke <b class="break-all text-foreground">{{ email }}</b
            >. Cek juga folder spam.
          </p>

          <!-- Satu input asli (autofill kode iOS tetap jalan), digambar sebagai sel -->
          <label class="relative block" @click="codeInput?.focus()">
            <span class="sr-only">Kode masuk {{ OTP_LENGTH }} digit</span>
            <span
              class="grid gap-1.5"
              :style="{ gridTemplateColumns: `repeat(${OTP_LENGTH}, minmax(0, 1fr))` }"
              aria-hidden="true"
            >
              <span
                v-for="i in OTP_LENGTH"
                :key="i"
                :class="[
                  'grid h-[54px] place-items-center rounded-[16px] border-2 bg-fill text-2xl font-bold',
                  codeFocused && i - 1 === activeCell && !pending
                    ? 'border-foreground'
                    : 'border-transparent',
                ]"
              >
                {{ code[i - 1] ?? '' }}
              </span>
            </span>
            <input
              ref="codeInput"
              :value="code"
              type="text"
              name="code"
              inputmode="numeric"
              autocomplete="one-time-code"
              :maxlength="OTP_LENGTH + 2"
              required
              class="absolute inset-0 h-full w-full cursor-text opacity-0"
              @input="onCodeInput"
              @focus="codeFocused = true"
              @blur="codeFocused = false"
            />
          </label>

          <IosButton
            type="submit"
            block
            class="mt-3 h-[54px]! text-lg! md:h-14!"
            :disabled="pending || code.length !== OTP_LENGTH"
          >
            {{ pending ? 'Memeriksa…' : 'Masuk' }}
          </IosButton>
          <div class="mt-1.5 flex items-center justify-between gap-2 text-body font-semibold">
            <button
              type="button"
              class="-ml-1.5 flex h-11 items-center gap-0.5 pr-2 active:opacity-50"
              @click="changeEmail"
            >
              <ChevronLeft class="size-5" stroke-width="2.4" aria-hidden="true" />Ganti email
            </button>
            <button
              type="button"
              class="h-11 active:opacity-50 disabled:text-muted-foreground"
              :disabled="resendIn > 0 || pending"
              @click="sendCode"
            >
              {{ resendIn > 0 ? `Kirim ulang dalam ${resendIn} dtk` : 'Kirim ulang' }}
            </button>
          </div>
        </form>
      </Transition>

      <p
        v-if="error"
        role="alert"
        class="m-0 mt-3 flex items-start justify-center gap-1.5 text-body font-semibold leading-[1.4] text-bad"
      >
        <CircleAlert class="mt-0.5 size-[17px] shrink-0" aria-hidden="true" />
        {{ error }}
      </p>
    </section>
  </main>
</template>

<style scoped>
/* Ganti langkah: geser sedikit + pudar, keluar lebih cepat dari masuk */
.step-enter-active {
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out);
}
.step-leave-active {
  transition:
    opacity 120ms var(--ease-out),
    transform 120ms var(--ease-out);
}
.step-enter-from {
  opacity: 0;
  transform: translateX(12px);
}
.step-leave-to {
  opacity: 0;
  transform: translateX(-8px);
}
@media (prefers-reduced-motion: reduce) {
  .step-enter-from,
  .step-leave-to {
    transform: none;
  }
}
</style>
