import { describe, expect, it } from 'vitest';
import { photoQuotaMessage } from './quota';

describe('photoQuotaMessage', () => {
  it('membedakan jatah user, aplikasi, dan akun baru yang habis', () => {
    expect(photoQuotaMessage({ blocked_by: 'user', quota_left: 0 })).toBe(
      'Jatah baca fotomu hari ini sudah habis. Coba lagi besok.',
    );
    expect(photoQuotaMessage({ blocked_by: 'app', quota_left: 0 })).toBe(
      'Jatah baca foto aplikasi hari ini sudah habis. Coba lagi besok.',
    );
    expect(photoQuotaMessage({ blocked_by: 'new_accounts', quota_left: 0 })).toBe(
      'Jatah baca foto untuk akun baru hari ini sudah habis. Coba lagi besok.',
    );
  });

  it('menyebut sisa jatah kalau fotonya cuma kebanyakan', () => {
    expect(photoQuotaMessage({ blocked_by: 'user', quota_left: 2 })).toBe(
      'Jatah baca fotomu hari ini tinggal 2. Kurangi fotonya atau coba lagi besok.',
    );
    expect(photoQuotaMessage({ blocked_by: 'app', quota_left: 4 })).toBe(
      'Jatah baca foto aplikasi hari ini tinggal 4. Kurangi fotonya atau coba lagi besok.',
    );
    expect(photoQuotaMessage({ blocked_by: 'new_accounts', quota_left: 1 })).toBe(
      'Jatah baca foto untuk akun baru hari ini tinggal 1. Kurangi fotonya atau coba lagi besok.',
    );
  });
});
