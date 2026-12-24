export function uid(prefix = ''): string {
  const rnd =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${rnd}` : rnd;
}

export type Rng = () => number;

export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j] as T, a[i] as T];
  }
  return a;
}

export function sample<T>(items: readonly T[], n: number, rng: Rng = Math.random): T[] {
  return shuffle(items, rng).slice(0, n);
}

/** Deterministic PRNG for tests (mulberry32). */
export function seededRng(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Shuffle while trying to avoid two adjacent items sharing the same key
 * (e.g. the same word asked twice in a row).
 */
export function shuffleAvoidingAdjacent<T>(
  items: readonly T[],
  key: (t: T) => string,
  rng: Rng = Math.random,
): T[] {
  const pool = shuffle(items, rng);
  const out: T[] = [];
  while (pool.length) {
    const prev = out.length ? key(out[out.length - 1] as T) : null;
    let idx = pool.findIndex((p) => key(p) !== prev);
    if (idx === -1) idx = 0;
    out.push(pool.splice(idx, 1)[0] as T);
  }
  return out;
}
