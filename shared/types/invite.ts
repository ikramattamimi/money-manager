/** Jawaban /api/books/invite-email. Undangannya sendiri sudah dibuat sebelum ini. */
export type InviteEmailResult =
  | { sent: true }
  | {
      sent: false;
      /**
       * not_configured = email belum disetel di server; sender_limit dan
       * recipient_limit = batas harian habis; failed = layanan email menolak
       */
      reason: 'not_configured' | 'sender_limit' | 'recipient_limit' | 'failed';
    };
