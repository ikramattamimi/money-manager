export interface TextPart {
  text: string;
  hit: boolean;
}

/** Pecah teks di setiap kemunculan kata yang dicari (huruf besar/kecil diabaikan) */
export function splitMatch(text: string, query: string): TextPart[] {
  const q = query.trim().toLowerCase();
  if (!q || !text) return text ? [{ text, hit: false }] : [];
  const lower = text.toLowerCase();
  // Huruf yang panjangnya berubah saat dikecilkan (mis. İ) membuat posisinya bergeser
  if (lower.length !== text.length) return [{ text, hit: false }];
  const parts: TextPart[] = [];
  let from = 0;
  for (let at = lower.indexOf(q); at >= 0; at = lower.indexOf(q, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), hit: false });
    parts.push({ text: text.slice(at, at + q.length), hit: true });
    from = at + q.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), hit: false });
  return parts;
}
