/** @jsxImportSource preact */
import { contentLabel } from './economyChoices.ts';
import { empireName, envoyLabel } from './empireContent.ts';
import { Tooltip } from './tooltip.tsx';

type Part = {
  op: string;
  label: string;
  value: number;
  pct: number | null;
  params: Record<string, number | string>;
  source: { id: string } | null;
};
export type Quantity = { unit: 'T10' | 'Q4' | 'integer'; total: number; parts: readonly Part[] };

export function formatNum(unit: Quantity['unit'], value: number) {
  const n = value / (unit === 'T10' ? 10 : unit === 'Q4' ? 4 : 1);
  return String(n);
}

export function Num({
  label,
  value,
  explainCity,
  openSource,
  unit = 'integer',
}: {
  label?: string;
  value: Quantity | number | '—';
  unit?: Quantity['unit'];
  explainCity?(id: number): Quantity | undefined;
  openSource?(id: string): void;
}) {
  if (typeof value !== 'object')
    return <>{typeof value === 'number' ? formatNum(unit, value) : value}</>;
  const signed = (n: number, unit: Quantity['unit']) => `${n > 0 ? '+' : ''}${formatNum(unit, n)}`;
  function lines(quantity: Quantity, nested = false) {
    return (
      <ul>
        {quantity.parts.map((part, index) => {
          if (!part.value && !(part.op === 'pct' && part.pct)) return null;
          const { cityState, count } = part.params;
          const name =
            part.label === 'BD_CITY_STATE_ENVOYS' &&
            typeof cityState === 'string' &&
            typeof count === 'number'
              ? envoyLabel(empireName(cityState), count)
              : contentLabel(part.label.replace(/^BD_/, '').toLowerCase());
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
    <Tooltip
      className="number-tooltip"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          class="num"
          onClick={(event) => {
            if (event.shiftKey && source) openSource?.(source.id);
          }}
        >
          {label}: {total}
        </button>
      )}
    >
      <strong>
        {label}: {total}
      </strong>
      {lines(value)}
      <hr />
      <strong>Total: {total}</strong>
    </Tooltip>
  );
}
