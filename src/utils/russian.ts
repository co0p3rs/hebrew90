// Russian text normalisation for answer checking.

export function stripStress(text: string): string {
  return text.normalize('NFD').replace(/́/g, '').normalize('NFC');
}

export function normalizeRussian(text: string): string {
  return stripStress(text)
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[‐-―-]/g, ' ')
    .replace(/[.,!?;:()[\]{}«»"'“”„…/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const al = a.length;
  const bl = b.length;
  if (!al) return bl;
  if (!bl) return al;
  let prev = Array.from({ length: bl + 1 }, (_, i) => i);
  for (let i = 1; i <= al; i++) {
    const cur = [i];
    for (let j = 1; j <= bl; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
    }
    prev = cur;
  }
  return prev[bl] ?? 0;
}
