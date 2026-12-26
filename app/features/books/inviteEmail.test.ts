import { describe, expect, it } from 'vitest';
import { inviteEmailText } from './inviteEmail';

const EMAIL = 'dodi@contoh.id';

describe('inviteEmailText', () => {
  it('email terkirim: tidak menyuruh membagikan link', () => {
    const text = inviteEmailText({ sent: true }, EMAIL);
    expect(text.detail).toBe('Email undangan terkirim ke dodi@contoh.id.');
    expect(text.toast).not.toContain('link');
  });

  it('batas harian habis: undangan tetap ada dan link bisa dibagikan', () => {
    for (const reason of ['sender_limit', 'recipient_limit'] as const) {
      const text = inviteEmailText({ sent: false, reason }, EMAIL);
      expect(text.toast).toContain('Bagikan link-nya');
      expect(text.detail).toContain('Undangan sudah dibuat');
      expect(text.detail).toContain('hari ini');
      expect(text.detail).toContain('Kirim link ini ke dodi@contoh.id');
    }
  });

  it('tiap alasan punya penjelasan sendiri', () => {
    const reasons = ['not_configured', 'sender_limit', 'recipient_limit', 'failed'] as const;
    const details = reasons.map((reason) => inviteEmailText({ sent: false, reason }, EMAIL).detail);
    expect(new Set(details).size).toBe(reasons.length);
    // Email belum disetel bukan salah user: jangan sebut batas atau kegagalan
    expect(details[0]).toBe('Kirim link ini ke dodi@contoh.id (WhatsApp, dsb.):');
  });
});
