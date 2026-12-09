/** @jsxImportSource preact */
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { contentLabel } from './economyChoices.ts';

type Part = {
  op: string;
  label: string;
  value: number;
  pct: number | null;
  params: Record<string, number | string>;
  source: { id: string } | null;
};
export type Quantity = { unit: 'T10' | 'Q4' | 'integer'; total: number; parts: readonly Part[] };
const delay = 300;
const bridge = 300;

export function formatNum(unit: Quantity['unit'], value: number) {
  const n = value / (unit === 'T10' ? 10 : unit === 'Q4' ? 4 : 1);
  return String(n);
}

export function Num({
  label,
  value,
  explainCity,
  openSource,
}: {
  label: string;
  value: Quantity;
  explainCity?(id: number): Quantity | undefined;
  openSource?(id: string): void;
}) {
  const id = useId();
  const timer = useRef<number>(0);
  const panel = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number }>();
  const clear = () => window.clearTimeout(timer.current);
  const hide = () => {
    clear();
    setAnchor(undefined);
  };
  const later = () => {
    clear();
    timer.current = window.setTimeout(hide, bridge);
  };
  useEffect(() => {
    window.addEventListener('scroll', hide, true);
    return () => {
      clear();
      window.removeEventListener('scroll', hide, true);
    };
  }, []);
  useEffect(() => {
    if (!anchor) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      hide();
    }
    document.addEventListener('keydown', dismiss, true);
    return () => document.removeEventListener('keydown', dismiss, true);
  }, [anchor]);
  useEffect(() => {
    if (!anchor || !panel.current) return;
    const { width, height } = panel.current.getBoundingClientRect();
    const flip = (at: number, size: number, end: number) =>
      Math.max(0, Math.min(end - size, at + size + 8 <= end ? at + 8 : at - size - 8));
    panel.current.style.left = `${flip(anchor.x, width, window.innerWidth)}px`;
    panel.current.style.top = `${flip(anchor.y, height, window.innerHeight)}px`;
  }, [anchor]);
  const signed = (n: number, unit: Quantity['unit']) => `${n > 0 ? '+' : ''}${formatNum(unit, n)}`;
  function lines(quantity: Quantity, nested = false) {
    return (
      <ul>
        {quantity.parts.map((part, index) => {
          if (!part.value && !(part.op === 'pct' && part.pct)) return null;
          const name = contentLabel(part.label.replace(/^BD_/, '').toLowerCase());
          const amount = signed(part.value, quantity.unit);
          const text =
            part.op === 'pct' && part.pct !== null
              ? `${name} ${part.pct > 0 ? '+' : ''}${part.pct}% (${amount})`
              : `${name}${part.op === 'clamp' ? ' (minimum 0)' : ''}: ${amount}`;
          const city =
            !nested && typeof part.params.city === 'number'
              ? explainCity?.(part.params.city)
              : undefined;
          return (
            <li key={index}>
              {city ? (
                <details>
                  <summary>{text}</summary>
                  {lines(city, true)}
                </details>
              ) : (
                text
              )}
              {part.source && openSource && (
                <button
                  type="button"
                  aria-label={`Civilopedia: ${part.source.id}`}
                  onClick={() => openSource(part.source!.id)}
                >
                  ?
                </button>
              )}
            </li>
          );
        })}
      </ul>
    );
  }
  const total = formatNum(value.unit, value.total);
  const source = value.parts.find((part) => part.source)?.source;
  return (
    <span
      class="num-anchor"
      onMouseLeave={later}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) later();
      }}
    >
      <button
        type="button"
        class="num"
        aria-describedby={anchor ? id : undefined}
        onMouseEnter={(event) => {
          if (anchor) {
            clear();
            return;
          }
          const { clientX: x, clientY: y } = event;
          clear();
          timer.current = window.setTimeout(() => setAnchor({ x, y }), delay);
        }}
        onFocus={(event) => {
          const { left: x, bottom: y } = event.currentTarget.getBoundingClientRect();
          clear();
          setAnchor({ x, y });
        }}
        onClick={(event) => {
          if (event.shiftKey && source) openSource?.(source.id);
        }}
      >
        {label}: {total}
      </button>
      {anchor && (
        <div id={id} ref={panel} class="number-tooltip" role="tooltip" onMouseEnter={clear}>
          <strong>
            {label}: {total}
          </strong>
          {lines(value)}
          <hr />
          <strong>Total: {total}</strong>
        </div>
      )}
    </span>
  );
}
