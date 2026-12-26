<script setup lang="ts">
import { Search } from '@lucide/vue';
import CatMark from '@/components/data/CatMark.vue';
import FieldRow from '@/components/data/FieldRow.vue';
import FormGroup from '@/components/data/FormGroup.vue';
import { FIELD_INPUT } from '@/components/data/field';
import type { Tone } from '@/components/data/tone';
import Segmented from '@/components/ios/Segmented.vue';
import { CATEGORY_ICONS } from '@/features/categories/icons';
import { NO_GLYPH, type Glyph } from '@/features/categories/mark';
import {
  EMOJI_CHOICES,
  ICON_CHOICES,
  searchChoices,
  type MarkChoice,
} from '@/features/categories/markChoices';
import { findEmoji } from '#shared/emoji';

// Pilih tanda kategori: ikon atau emoji, dicari dengan kata sehari-hari, atau
// emoji apa pun dari keyboard. Memilih yang satu menghapus yang lain; "Tanpa
// ikon" = koin warna, atau tanda induknya untuk sub-kategori.
const props = defineProps<{
  tone: Tone;
  /** Tanda induk yang dipakai selama belum memilih; null = kategori utama */
  inherited: Glyph | null;
  page?: boolean;
}>();
const model = defineModel<Glyph>({ required: true });

const KINDS = [
  { value: 'icon', label: 'Ikon' },
  { value: 'emoji', label: 'Emoji' },
] as const;
const kind = ref<'icon' | 'emoji'>(model.value.emoji ? 'emoji' : 'icon');
const query = ref('');
const id = useId();

/** ❤ dan ❤️ emoji yang sama; keyboard tidak selalu menyertakan penandanya */
const bare = (emoji: string) => emoji.replaceAll('\uFE0F', '');
const all = computed(() => (kind.value === 'icon' ? ICON_CHOICES : EMOJI_CHOICES));
const choices = computed(() => searchChoices(all.value, query.value));
const isOn = (c: MarkChoice) =>
  kind.value === 'icon' ? model.value.icon === c.key : bare(model.value.emoji) === bare(c.key);
function pick(c: MarkChoice) {
  error.value = '';
  model.value = kind.value === 'icon' ? { emoji: '', icon: c.key } : { emoji: c.key, icon: '' };
}

const chosen = computed(() => !!model.value.emoji || !!model.value.icon);
const shown = computed(() => (chosen.value ? model.value : (props.inherited ?? NO_GLYPH)));
const title = computed(() => {
  if (!chosen.value) return props.inherited ? 'Ikut induk' : 'Koin warna';
  const { emoji, icon } = model.value;
  return emoji
    ? (EMOJI_CHOICES.find((c) => bare(c.key) === bare(emoji))?.label ?? 'Emoji pilihan')
    : (ICON_CHOICES.find((c) => c.key === icon)?.label ?? 'Ikon');
});
function clear() {
  error.value = '';
  model.value = NO_GLYPH;
}

const error = ref('');
/** Ambil satu emoji dari ketikan (yang terakhir); tulisan biasa ditolak */
function typeEmoji(event: Event) {
  const input = event.target as HTMLInputElement;
  const typed = input.value.trim();
  const emoji = findEmoji(typed).pop() ?? '';
  error.value = typed && !emoji ? 'Isi dengan emoji, bukan tulisan.' : '';
  if (emoji) model.value = { emoji, icon: '' };
  else if (!typed && model.value.emoji) model.value = NO_GLYPH;
  input.value = emoji || (typed ? model.value.emoji : '');
}
</script>

<template>
  <FormGroup label="Ikon" :page="page">
    <div class="flex min-h-[60px] items-center gap-3 px-[18px] py-1.5">
      <CatMark v-bind="shown" :tone="tone" :size="44" />
      <span class="min-w-0 flex-1" aria-live="polite">
        <b class="block truncate text-bar font-semibold leading-snug">{{ title }}</b>
        <small class="block truncate text-label leading-snug text-muted-foreground">{{
          chosen ? (model.emoji ? 'Emoji' : 'Ikon') : 'Belum memilih ikon'
        }}</small>
      </span>
      <button
        v-if="chosen"
        type="button"
        class="h-11 shrink-0 px-2 text-body font-semibold active:opacity-50"
        @click="clear"
      >
        Tanpa ikon
      </button>
    </div>

    <div class="flex flex-col gap-2 px-[18px] pb-2">
      <Segmented v-model="kind" :options="KINDS" label="Jenis tanda" />
      <label class="flex h-11 items-center gap-2 rounded-full bg-fill px-4">
        <Search class="size-[18px] shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="sr-only">Cari {{ kind === 'icon' ? 'ikon' : 'emoji' }}</span>
        <!-- Enter menutup keyboard, tidak mengirim form -->
        <input
          v-model="query"
          type="search"
          enterkeyhint="search"
          autocomplete="off"
          class="h-full min-w-0 flex-1 bg-transparent text-row outline-none placeholder:text-ter"
          :placeholder="kind === 'icon' ? 'Cari ikon, mis. bensin' : 'Cari emoji, mis. kucing'"
          @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
        />
      </label>
    </div>

    <!-- Tinggi tetap supaya isi di bawahnya tidak melompat saat mencari; baris terakhir
         terlihat separuh sebagai tanda bisa digulir -->
    <div class="relative h-[222px] overflow-y-auto overscroll-contain px-3 pb-2">
      <p
        v-if="!choices.length"
        class="m-0 px-1.5 pt-3 text-center text-body text-muted-foreground"
        role="status"
      >
        Tidak ada {{ kind === 'icon' ? 'ikon' : 'emoji' }} untuk "{{ query.trim() }}".
        {{
          kind === 'icon'
            ? 'Coba kata lain, atau pakai emoji.'
            : 'Coba kata lain, atau tulis emojinya di bawah.'
        }}
      </p>
      <div
        v-else
        :key="kind"
        class="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] justify-items-center gap-1.5"
        role="radiogroup"
        :aria-label="kind === 'icon' ? 'Ikon' : 'Emoji'"
      >
        <label v-for="c in choices" :key="c.key" class="relative cursor-pointer" :title="c.label">
          <input
            type="radio"
            :name="`${id}-${kind}`"
            :value="c.key"
            :checked="isOn(c)"
            :aria-label="c.label"
            class="peer sr-only"
            @change="pick(c)"
          />
          <span
            :class="[
              'mark-cell grid size-11 place-items-center rounded-full peer-focus-visible:ring-2 peer-focus-visible:ring-inset peer-focus-visible:ring-ring',
              kind === 'icon'
                ? 'peer-checked:bg-foreground peer-checked:text-background'
                : 'text-2xl leading-none peer-checked:bg-fill peer-checked:ring-2 peer-checked:ring-inset peer-checked:ring-foreground',
            ]"
          >
            <component
              :is="CATEGORY_ICONS[c.key]"
              v-if="kind === 'icon'"
              class="size-[22px]"
              stroke-width="2.1"
              aria-hidden="true"
            />
            <template v-else>{{ c.key }}</template>
          </span>
        </label>
      </div>
    </div>

    <FieldRow v-if="kind === 'emoji'" label="Emoji lain" :for="`${id}-emoji`" :error="error">
      <input
        :id="`${id}-emoji`"
        type="text"
        :value="model.emoji"
        :class="FIELD_INPUT"
        autocomplete="off"
        placeholder="Tulis atau tempel"
        :aria-invalid="!!error || undefined"
        @input="typeEmoji"
        @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
      />
    </FieldRow>
  </FormGroup>
</template>

<style scoped>
.mark-cell {
  transition: transform 120ms var(--ease-out);
}
.mark-cell:active {
  transform: scale(0.92);
}
</style>
