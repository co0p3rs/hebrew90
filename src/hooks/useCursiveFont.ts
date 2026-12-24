import { useEffect, useState } from 'react';

export const CURSIVE_FONT_FAMILY = 'Hebrew90 Cursive';
export const CURSIVE_FONT_URL = `${import.meta.env.BASE_URL}fonts/hebrew-cursive.otf`;

type Status = 'loading' | 'available' | 'missing';
let cached: Promise<Status> | null = null;

/**
 * Loads the optional, locally bundled Hebrew cursive (handwriting) font.
 * No handwritten shapes are ever synthesised: if the font file is not bundled,
 * handwriting features explain the limitation instead.
 */
function loadCursive(): Promise<Status> {
  cached ??= (async () => {
    try {
      if (typeof FontFace === 'undefined') return 'missing';
      const res = await fetch(CURSIVE_FONT_URL, { method: 'GET' });
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || type.includes('text/html')) return 'missing';
      const face = new FontFace(CURSIVE_FONT_FAMILY, await res.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      return 'available';
    } catch {
      return 'missing';
    }
  })();
  return cached;
}

export function useCursiveFont(): Status {
  const [status, setStatus] = useState<Status>('loading');
  useEffect(() => {
    let alive = true;
    void loadCursive().then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}
