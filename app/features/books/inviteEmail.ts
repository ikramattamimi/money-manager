import type { InviteEmailResult } from '#shared/types/invite';

/**
 * Teks setelah undangan dibuat: `toast` ringkas dan `detail` di atas link.
 * Undangannya tetap berlaku walau emailnya tidak terkirim, jadi selain "terkirim"
 * semuanya mengarahkan ke membagikan link sendiri.
 */
export function inviteEmailText(
  result: InviteEmailResult,
  email: string,
): { toast: string; detail: string } {
  if (result.sent)
    return {
      toast: `Undangan dikirim ke ${email}`,
      detail: `Email undangan terkirim ke ${email}.`,
    };
  const share = `Kirim link ini ke ${email} (WhatsApp, dsb.):`;
  switch (result.reason) {
    case 'sender_limit':
      return {
        toast: 'Jatah email hari ini habis. Bagikan link-nya.',
        detail: `Undangan sudah dibuat, tapi jatah email undanganmu hari ini habis. ${share}`,
      };
    case 'recipient_limit':
      return {
        toast: 'Undangan dibuat tanpa email. Bagikan link-nya.',
        detail: `Undangan sudah dibuat, tapi alamat ini sudah menerima batas email undangan hari ini. ${share}`,
      };
    case 'failed':
      return {
        toast: 'Emailnya gagal dikirim. Bagikan link-nya.',
        detail: `Undangan sudah dibuat, tapi emailnya gagal dikirim. ${share}`,
      };
    case 'not_configured':
      return { toast: 'Undangan dibuat. Bagikan link-nya.', detail: share };
  }
}
