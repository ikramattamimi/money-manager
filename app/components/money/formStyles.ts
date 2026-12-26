// Kelas bersama form gaya grup baris (form akun, grup, total, sesuaikan saldo).
// Ditulis utuh supaya terbaca pemindai Tailwind.

/** Judul bagian di atas grup baris */
export const FORM_SH =
  'm-0 px-[var(--form-text,0px)] pb-1 pt-5 text-[19px] font-extrabold leading-tight';

/** Keterangan di bawah grup baris */
export const FORM_NOTE =
  'm-0 px-[var(--form-text,0px)] pt-1.5 text-label leading-[1.4] text-muted-foreground';

/** Isian teks rata kanan di baris */
export const FORM_INPUT =
  'h-9 min-w-0 flex-1 bg-transparent text-right text-row font-semibold outline-none placeholder:font-medium placeholder:text-ter';

/** Pilihan bawaan (roda iOS) rata kanan di baris */
export const FORM_SELECT =
  'max-w-[55%] appearance-none bg-transparent text-right text-row text-muted-foreground outline-none [text-align-last:right] focus-visible:text-foreground';

/** Grup baris melebar ke tepi halaman (14px) atau tepi dialog (18px) */
export const formGroup = (page?: boolean) => ['overflow-hidden', page ? '-mx-3.5' : '-mx-[18px]'];
