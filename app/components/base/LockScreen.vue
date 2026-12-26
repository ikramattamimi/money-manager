<script setup lang="ts">
import { APP_NAME } from '#shared/brand';
import { Delete } from '@lucide/vue';
import IosButton from '@/components/ios/IosButton.vue';
import { MAX_ATTEMPTS, useLock } from '@/features/lock/useLock';

// Layar kunci PIN: koin mengintip dari lubang kunci, titik sebanyak digit PIN,
// papan angka pil 66px; keyboard fisik juga bisa. Lubang kunci mengecil di layar
// pendek dan hilang kalau tidak muat. PIN
// diperiksa otomatis setelah digit terakhir, salah = titik bergetar lalu
// kosong. Setelah 5 kali salah hanya bisa masuk ulang dengan kode email.
const lock = useLock();
const pin = ref('');
const checking = ref(false);
const wrong = ref(false);
const dots = ref<HTMLElement>();
const holeId = useId();
const length = computed(() => lock.config.value?.length ?? 4);

async function press(digit: string) {
  if (checking.value || lock.tooMany.value || pin.value.length >= length.value) return;
  wrong.value = false;
  pin.value += digit;
  if (pin.value.length < length.value) return;
  checking.value = true;
  const ok = await lock.unlock(pin.value);
  checking.value = false;
  if (ok) {
    pin.value = '';
    return;
  }
  wrong.value = true;
  navigator.vibrate?.(80);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  dots.value?.animate(
    reduce
      ? [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }]
      : [0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 320, easing: 'ease-out' },
  );
  setTimeout(() => (pin.value = ''), 320);
}

function back() {
  if (!checking.value) pin.value = pin.value.slice(0, -1);
}

function onKey(event: KeyboardEvent) {
  if (/^\d$/.test(event.key)) press(event.key);
  else if (event.key === 'Backspace') back();
}
onMounted(() => document.addEventListener('keydown', onKey));
onBeforeUnmount(() => document.removeEventListener('keydown', onKey));

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const left = computed(() => MAX_ATTEMPTS - lock.attempts.value);
</script>

<template>
  <div
    class="fixed inset-0 z-[100] overflow-y-auto bg-background pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)]"
    role="dialog"
    aria-modal="true"
    aria-labelledby="lock-title"
  >
    <div
      class="mx-auto flex min-h-full w-full max-w-[390px] flex-col items-center justify-center py-3 text-center"
    >
      <svg class="lock-hole mb-[18px] shrink-0" viewBox="119 74 152 232" aria-hidden="true">
        <clipPath :id="holeId">
          <path
            d="M195 74a76 76 0 0 1 44 138l22 82a10 10 0 0 1-10 12H139a10 10 0 0 1-10-12l22-82a76 76 0 0 1 44-138Z"
          />
        </clipPath>
        <g :clip-path="`url(#${holeId})`">
          <rect x="100" y="60" width="190" height="260" fill="var(--hat)" />
          <circle cx="206" cy="196" r="62" fill="var(--coin)" />
          <circle cx="226" cy="190" r="15" fill="var(--background)" />
        </g>
      </svg>

      <h1 id="lock-title" class="m-0 text-[28px] font-extrabold leading-tight">
        {{ lock.tooMany.value ? `${APP_NAME} terkunci` : 'Masukkan PIN' }}
      </h1>
      <p
        :class="[
          'm-0 mt-0.5 min-h-6 px-6 text-row',
          wrong || lock.tooMany.value ? 'font-semibold text-bad' : 'text-muted-foreground',
        ]"
        aria-live="polite"
      >
        <template v-if="lock.tooMany.value"
          >Terlalu banyak salah. Masuk lagi dengan kode email.</template
        >
        <template v-else-if="wrong">PIN salah, sisa {{ left }} percobaan</template>
        <template v-else>{{ APP_NAME }} terkunci</template>
      </p>

      <template v-if="!lock.tooMany.value">
        <div ref="dots" class="mt-[18px] flex gap-[15px]" aria-hidden="true">
          <span
            v-for="i in length"
            :key="i"
            :class="[
              'size-[15px] rounded-full border-2',
              i <= pin.length
                ? wrong
                  ? 'border-bad bg-bad'
                  : 'border-foreground bg-foreground'
                : 'border-muted-foreground',
            ]"
          />
        </div>
        <span class="sr-only" aria-live="polite">{{ pin.length }} dari {{ length }} digit</span>

        <div class="lock-pad grid w-full grid-cols-3 gap-x-3.5 gap-y-2.5 px-12">
          <button
            v-for="k in KEYS"
            :key="k"
            type="button"
            class="lock-key rounded-full bg-fill"
            @click="press(k)"
          >
            {{ k }}
          </button>
          <span />
          <button type="button" class="lock-key rounded-full bg-fill" @click="press('0')">0</button>
          <button
            type="button"
            class="lock-key grid place-items-center rounded-full"
            aria-label="Hapus satu digit"
            @click="back"
          >
            <Delete class="size-[27px]" stroke-width="1.9" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          class="mt-3.5 h-11 px-4 text-row font-semibold text-muted-foreground active:opacity-50"
          @click="lock.forget()"
        >
          Lupa PIN?
        </button>
      </template>
      <IosButton v-else class="mt-8 min-w-[260px]" @click="lock.forget()">
        Masuk dengan kode email
      </IosButton>
    </div>
  </div>
</template>

<style scoped>
/* 844px = ukuran rancangan; layar lebih pendek mengecilkan lubang kuncinya */
.lock-hole {
  height: clamp(60px, calc(100dvh - 566px), 232px);
}
.lock-pad {
  margin-top: clamp(18px, 5.2dvh, 44px);
}
@media (max-height: 626px) {
  .lock-hole {
    display: none;
  }
}
/* Tekan: isian lebih gelap seketika, lepas memudar (seperti keypad iOS) */
.lock-key {
  height: 66px;
  font-size: 30px;
  font-weight: 600;
  line-height: 1;
  transition: background-color 280ms ease-out;
}
.lock-key:active {
  background: var(--fill-press);
  transition: none;
}
@media (max-height: 520px) {
  .lock-key {
    height: 48px;
    font-size: 24px;
  }
}
</style>
