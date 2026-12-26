<script setup lang="ts">
import { Check } from '@lucide/vue';
import CatMark from '@/components/data/CatMark.vue';
import FieldRow from '@/components/data/FieldRow.vue';
import FormGroup from '@/components/data/FormGroup.vue';
import { FIELD_BUTTON, FIELD_INPUT } from '@/components/data/field';
import { TONE_FILL } from '@/components/data/tone';
import GroupRow from '@/components/ios/GroupRow.vue';
import IosButton from '@/components/ios/IosButton.vue';
import IosSheet from '@/components/ios/IosSheet.vue';
import { useActiveBook } from '@/features/books/useActiveBook';
import type { Category, CategoryKind } from '@/features/categories/api';
import { asTone, CATEGORY_TONES } from '@/features/categories/icons';
import {
  categoryMark,
  displayName,
  NO_GLYPH,
  NO_ICON,
  ownGlyph,
  type Glyph,
} from '@/features/categories/mark';
import { useCategories, useCategoryMutations } from '@/features/categories/useCategories';
import { findEmoji, splitEmoji } from '#shared/emoji';
import FormDialogHeader from './FormDialogHeader.vue';
import MarkPicker from './MarkPicker.vue';

// Tambah/ubah kategori: nama, induk (2 level), warna, ikon atau emoji. Emoji di
// depan nama (kategori lama atau diketik) pindah jadi tandanya dan disimpan di
// kolom emoji. Subkategori selalu memakai warna induknya, jadi pilihan warnanya
// disembunyikan. Mengarsipkan menyembunyikan dari pilihan, transaksi lama tetap
// menampilkan namanya (ada Urungkan).
const props = defineProps<{
  category: Category | null;
  kind: CategoryKind;
  titleId: string;
  page?: boolean;
}>();
const emit = defineEmits<{ close: [] }>();

const { bookId } = useActiveBook();
const categories = useCategories();
const mutations = useCategoryMutations();
const toast = useToast();

const hasChildren = computed(
  () =>
    !!props.category &&
    (categories.data.value ?? []).some((c) => c.parent_id === props.category!.id),
);
const parents = computed(() =>
  categories.tree(props.kind).filter((p) => p.id !== props.category?.id),
);

const form = reactive({
  name: displayName(props.category?.name ?? ''),
  parentId: props.category?.parent_id ?? '',
  tone: asTone(props.category?.tone ?? 'r1'),
  glyph: ((props.category && ownGlyph(props.category)) ?? NO_GLYPH) as Glyph,
});
const error = ref('');
const parentOpen = ref(false);
const parentName = computed(() => categories.label(form.parentId) || 'Kategori utama');
/** Tanda induk: warna dan ikon yang dipakai sub-kategori selama belum memilih */
const parentMark = computed(() =>
  form.parentId ? categoryMark(categories.byId.value.get(form.parentId)) : null,
);
function pickParent(id: string) {
  form.parentId = id;
  parentOpen.value = false;
}

/** Emoji yang diketik di depan nama pindah jadi tanda kategori */
function moveEmoji() {
  const { emoji, name } = splitEmoji(form.name);
  if (!emoji) return;
  form.name = name;
  form.glyph = { emoji: findEmoji(emoji)[0]!, icon: '' };
}

function save() {
  moveEmoji();
  error.value = form.name.trim() ? '' : 'Isi nama kategori.';
  if (error.value || !bookId.value) return;
  const data = {
    name: form.name.trim(),
    parent_id: form.parentId || null,
    tone: parentMark.value?.tone ?? form.tone,
    emoji: form.glyph.emoji,
    icon: form.glyph.icon || NO_ICON,
  };
  if (props.category) {
    mutations.update.mutate(
      { id: props.category.id, patch: data },
      { onSuccess: () => toast.show('Kategori disimpan') },
    );
  } else {
    const siblings = (categories.data.value ?? []).filter(
      (c) => c.kind === props.kind && c.parent_id === data.parent_id,
    );
    mutations.create.mutate(
      { ...data, book_id: bookId.value, kind: props.kind, sort: siblings.length },
      { onSuccess: () => toast.show(`Kategori ${data.name} ditambahkan`) },
    );
  }
  emit('close');
}

function toggleArchive() {
  if (!props.category) return;
  const { id } = props.category;
  const name = displayName(props.category.name);
  const archived = !props.category.archived;
  mutations.update.mutate(
    { id, patch: { archived } },
    {
      onSuccess: () =>
        toast.show(archived ? `${name} diarsipkan` : `${name} dipulihkan`, () =>
          mutations.update.mutate({ id, patch: { archived: !archived } }),
        ),
    },
  );
  emit('close');
}

const TONE_NAME: Record<string, string> = {
  r1: 'Biru',
  r2: 'Oranye',
  r3: 'Hijau',
  r4: 'Kuning',
  r5: 'Merah muda',
  r6: 'Ungu',
  neutral: 'Abu-abu',
};
</script>

<template>
  <form
    :id="`${titleId}-form`"
    class="flex flex-col gap-3.5 pb-4"
    novalidate
    @submit.prevent="save"
  >
    <FormDialogHeader
      v-if="!page"
      :title="category ? 'Ubah kategori' : 'Kategori baru'"
      :title-id="titleId"
      @close="emit('close')"
    />

    <p class="m-0 text-center text-label text-muted-foreground">
      {{ kind === 'income' ? 'Kategori pemasukan' : 'Kategori pengeluaran' }}
    </p>

    <FormGroup
      :page="page"
      :foot="
        hasChildren
          ? 'Kategori yang punya subkategori tidak bisa dijadikan subkategori.'
          : form.parentId
            ? 'Subkategori memakai warna induknya.'
            : 'Pilih induk untuk menjadikannya subkategori.'
      "
    >
      <FieldRow label="Nama" for="cat-name" :error="error" :label-width="64">
        <input
          id="cat-name"
          v-model="form.name"
          type="text"
          maxlength="60"
          :class="FIELD_INPUT"
          autocomplete="off"
          placeholder="mis. Makan"
          :aria-invalid="!!error || undefined"
          @change="moveEmoji"
        />
      </FieldRow>
      <FieldRow label="Induk" for="cat-parent" :label-width="64">
        <button
          id="cat-parent"
          type="button"
          :disabled="hasChildren"
          :class="[FIELD_BUTTON, 'disabled:opacity-50', !form.parentId && 'text-muted-foreground']"
          @click="parentOpen = true"
        >
          <span class="truncate">{{ parentName }}</span>
        </button>
      </FieldRow>
    </FormGroup>

    <FormGroup v-if="!form.parentId" label="Warna" :page="page">
      <div class="flex flex-wrap gap-2.5 px-[18px] py-3" role="radiogroup" aria-label="Warna">
        <button
          v-for="t in CATEGORY_TONES"
          :key="t"
          type="button"
          role="radio"
          :aria-checked="form.tone === t"
          :aria-label="TONE_NAME[t] ?? t"
          :class="[
            'cat-pick grid size-9 place-items-center rounded-full text-background',
            TONE_FILL[t],
          ]"
          @click="form.tone = t"
        >
          <Check v-if="form.tone === t" class="size-4" stroke-width="3" aria-hidden="true" />
        </button>
      </div>
    </FormGroup>

    <MarkPicker
      v-model="form.glyph"
      :tone="parentMark?.tone ?? form.tone"
      :inherited="parentMark"
      :page="page"
    />

    <template v-if="category">
      <IosButton variant="gray" block class="mt-2" @click="toggleArchive">
        {{ category.archived ? 'Pulihkan kategori' : 'Arsipkan kategori' }}
      </IosButton>
      <p class="m-0 -mt-1.5 px-4 text-center text-label text-muted-foreground">
        {{
          category.archived
            ? 'Muncul lagi di pilihan kategori.'
            : 'Tidak muncul di pilihan, transaksi lama tetap menampilkan namanya.'
        }}
      </p>
    </template>

    <IosSheet v-model:open="parentOpen" title="Induk">
      <GroupRow title="Kategori utama" subtitle="Tanpa induk" @click="pickParent('')">
        <template #end>
          <Check v-if="!form.parentId" class="size-5" stroke-width="2.6" aria-hidden="true" />
        </template>
      </GroupRow>
      <GroupRow
        v-for="p in parents"
        :key="p.id"
        :title="displayName(p.name)"
        @click="pickParent(p.id)"
      >
        <template #icon><CatMark v-bind="categories.mark(p.id)" :size="32" /></template>
        <template #end>
          <Check
            v-if="form.parentId === p.id"
            class="size-5"
            stroke-width="2.6"
            aria-hidden="true"
          />
        </template>
      </GroupRow>
    </IosSheet>
  </form>
</template>

<style scoped>
.cat-pick {
  transition: transform 120ms var(--ease-out);
}
.cat-pick:active {
  transform: scale(0.92);
}
</style>
