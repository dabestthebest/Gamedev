import names from '../../data/i18n/en/religions.json' with { type: 'json' };

export function religionName(id: string): string {
  const key = id.toUpperCase().replace('.', '_') + '_NAME';
  return (names as Readonly<Record<string, string>>)[key] ?? id;
}

const reservedNames = new Set(Object.values(names).map((name) => name.toLowerCase()));

export const isReservedReligionName = (name: string) => reservedNames.has(name.toLowerCase());
