import type { Collector } from '../collectors.ts';
import { quartiles } from '../statistics.ts';

export default {
  id: 'unit',
  doc: 'units-combat.md',
  collect(record) {
    const lengths = record.sieges.flatMap(({ length }) => (length === null ? [] : [length]));
    const value = quartiles(lengths).median;
    return value === null
      ? []
      : [
          {
            metric: 'Median successful siege length',
            value,
            band: '≤ 8 turns',
            warning: value > 8,
          },
        ];
  },
} satisfies Collector;
