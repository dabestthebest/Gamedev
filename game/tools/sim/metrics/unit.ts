import type { Collector } from '../collectors.ts';
import { pct, row } from '../measure.ts';
import { quartiles } from '../statistics.ts';

export default {
  id: 'unit',
  doc: 'units-combat.md',
  collect(record) {
    const lengths = record.sieges.flatMap(({ length }) => (length === null ? [] : [length]));
    const value = quartiles(lengths).median;
    const siege =
      value === null
        ? []
        : [
            {
              metric: 'Median successful siege length',
              value,
              band: '≤ 8 turns',
              warning: value > 8,
            },
          ];
    return [
      ...siege,
      ...(record.supply ?? []).map(({ turn, civ, gated, unsupplied }) =>
        row(`T${turn} seat ${civ}: unsupplied gated units (%)`, pct(unsupplied, gated)),
      ),
      ...(record.income ?? []).flatMap(({ civ, focus, gold, upkeep, net }) => [
        row(`T150 seat ${civ}: unit upkeep share of gold income (%)`, pct(upkeep, gold)),
        ...(focus === 'domination'
          ? [row(`T150 seat ${civ} (domination): net gold income`, net / 10, 0)]
          : []),
      ]),
    ];
  },
} satisfies Collector;
