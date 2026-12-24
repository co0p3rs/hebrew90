import { Eraser, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CURSIVE_FONT_FAMILY } from '@/hooks/useCursiveFont';
import { tr } from '@/i18n';

interface Props {
  letter: string;
  guide: 'none' | 'print' | 'cursive';
}

type Stroke = { x: number; y: number }[];

/**
 * Free-hand practice canvas with an optional faint tracing guide.
 * There is no handwriting recognition — the learner compares with the sample.
 */
export function HandwritingCanvas({ letter, guide }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);

  const redraw = useCallback(
    (extra?: Stroke) => {
      const c = canvasRef.current;
      const ctx = c?.getContext('2d');
      if (!c || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== w * dpr || c.height !== h * dpr) {
        c.width = w * dpr;
        c.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const dark = document.documentElement.classList.contains('dark');
      // Writing lines.
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      [0.25, 0.75].forEach((p) => {
        ctx.beginPath();
        ctx.moveTo(0, h * p);
        ctx.lineTo(w, h * p);
        ctx.stroke();
      });
      if (guide !== 'none') {
        ctx.fillStyle = dark ? 'rgba(61,216,123,0.18)' : 'rgba(12,155,72,0.14)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        const family =
          guide === 'cursive' ? `"${CURSIVE_FONT_FAMILY}"` : '"Rubik Variable", Rubik, sans-serif';
        ctx.font = `${Math.round(h * 0.62)}px ${family}`;
        ctx.fillText(letter, w / 2, h / 2);
      }
      ctx.strokeStyle = dark ? '#e9eeec' : '#141c18';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const s of extra ? [...strokes, extra] : strokes) {
        if (!s.length) continue;
        ctx.beginPath();
        ctx.moveTo(s[0]?.x ?? 0, s[0]?.y ?? 0);
        for (const p of s.slice(1)) ctx.lineTo(p.x, p.y);
        if (s.length === 1) ctx.lineTo((s[0]?.x ?? 0) + 0.1, s[0]?.y ?? 0);
        ctx.stroke();
      }
    },
    [letter, guide, strokes],
  );

  useEffect(() => {
    redraw();
    const onResize = () => redraw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [redraw]);

  useEffect(() => {
    setStrokes([]);
  }, [letter]);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  return (
    <div className="space-y-3">
      <canvas
        ref={canvasRef}
        className="h-72 w-full touch-none rounded-3xl border-2 border-ink-200 bg-white dark:border-ink-700 dark:bg-ink-900"
        aria-label={`${tr('Поле для письма буквы', 'Writing area for the letter')} ${letter}`}
        role="img"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = [pos(e)];
          redraw(drawing.current);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          drawing.current.push(pos(e));
          redraw(drawing.current);
        }}
        onPointerUp={() => {
          const s = drawing.current;
          drawing.current = null;
          if (s) setStrokes((list) => [...list, s]);
        }}
        onPointerCancel={() => {
          drawing.current = null;
          redraw();
        }}
      />
      <div className="flex gap-2">
        <button
          className="btn-secondary btn-sm"
          onClick={() => setStrokes((s) => s.slice(0, -1))}
          disabled={!strokes.length}
        >
          <Undo2 size={16} /> {tr('Отменить штрих', 'Undo stroke')}
        </button>
        <button className="btn-secondary btn-sm" onClick={() => setStrokes([])} disabled={!strokes.length}>
          <Eraser size={16} /> {tr('Очистить', 'Clear')}
        </button>
      </div>
    </div>
  );
}
