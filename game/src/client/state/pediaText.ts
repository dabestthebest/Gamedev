import type { Ruleset } from '#data/ruleset.ts';

type Schema = {
  $ref?: string;
  properties?: Record<string, Schema>;
  items?: Schema;
  oneOf?: Schema[];
  anyOf?: Schema[];
};
const schemas = import.meta.glob<Schema>('../../../data/schema/*.schema.json', {
  eager: true,
  import: 'default',
});
const files = import.meta.glob<Record<string, unknown> | Record<string, unknown>[]>(
  '../../../data/rules/**/*.json',
  { eager: true, import: 'default' },
);

function numericKind(schema: Schema): string | undefined {
  return (
    schema.$ref?.split('/').at(-1) ?? (schema.anyOf ?? schema.oneOf)?.map(numericKind).find(Boolean)
  );
}

function fieldKind(schema: Schema | undefined, field: string): string | undefined {
  if (schema?.properties?.[field]) return numericKind(schema.properties[field]) ?? 'int';
  return schema?.oneOf?.map((row) => fieldKind(row, field)).find(Boolean);
}

export function pediaField(file: string, field: string, value: number) {
  const schema = schemas['../../../data/schema/' + file + '.schema.json'];
  return formatPediaNumber(value, fieldKind(schema?.items, field));
}

export function formatPediaNumber(value: number, kind?: string) {
  const magnitude = Math.abs(value) / (kind === 'amount' ? 10 : kind === 'moves' ? 4 : 1);
  const whole = Math.floor(magnitude);
  const fraction = kind === 'moves' && ['¼', '½', '¾'][Math.round((magnitude - whole) * 4) - 1];
  return (value < 0 ? '−' : '') + (fraction ? (whole || '') + fraction : String(magnitude));
}

export function pediaText(rules: Ruleset, text: string) {
  return text.replace(/\{([^{}]+)\}/g, (placeholder, path: string) => {
    const [category, first, second, field, ...rest] = path.split('.');
    const root = '../../../data/rules/';
    if (category === 'constants' && first && second && field === undefined) {
      const file = files[root + 'constants/' + first.toLowerCase() + '.json'];
      const cell = file && !Array.isArray(file) ? file[second] : undefined;
      const value = rules.constants[first]?.[second];
      if (
        typeof value === 'number' &&
        cell &&
        typeof cell === 'object' &&
        'kind' in cell &&
        typeof cell.kind === 'string'
      )
        return formatPediaNumber(value, cell.kind);
    } else if (category && first && second && field && rest.length === 0) {
      const file = files[root + category + '.json'];
      const id = first + '.' + second;
      const row = Array.isArray(file)
        ? file.find((entry) => entry.id === id)
        : Object.values(file ?? {})
            .filter(
              (group): group is Record<string, unknown> => !!group && typeof group === 'object',
            )
            .map((group) => group[id])
            .find((entry) => entry && typeof entry === 'object');
      const value = rules.records[id]?.[field];
      if (row && typeof value === 'number') return pediaField(category, field, value);
    }
    return placeholder;
  });
}
