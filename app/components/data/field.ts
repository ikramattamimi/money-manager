// Kelas isian di dalam FieldRow (mockup .fin): tanpa bingkai, rata kanan,
// 16px supaya iOS tidak memperbesar halaman saat fokus.
export const FIELD_INPUT =
  'h-[34px] w-full min-w-0 flex-1 bg-transparent text-right text-row font-semibold outline-none [appearance:textfield] placeholder:font-medium placeholder:text-ter disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none';

/** Tanggal: rata kanan di iOS; di komputer kolomnya menyusut supaya teksnya ikut ke kanan */
export const DATE_INPUT = `${FIELD_INPUT} appearance-none pointer-fine:w-auto pointer-fine:flex-none [&::-webkit-date-and-time-value]:text-right`;

/** Tombol nilai di FieldRow yang membuka lembar pilihan */
export const FIELD_BUTTON =
  'flex h-[34px] min-w-0 flex-1 items-center justify-end gap-1.5 text-right text-row font-semibold active:opacity-50';
