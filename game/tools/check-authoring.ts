import { checkContentRecords, readContentInputs } from './check-content.ts';

const englishBundles: Readonly<Record<string, string>> = {
  'beliefs.json': 'beliefs.json',
  'dedications.json': 'era-moments.json',
  'religions.json': 'religions.json',
  'village-rewards.json': 'village-rewards.json',
  'city-states.json': 'city-states.json',
  'diplomacy.json': 'diplomacy.json',
};

function englishFields(id: string, file: string) {
  if (file === 'religions.json') return ['NAME'];
  if (file === 'city-states.json' && id.startsWith('quest.')) return ['DESC'];
  if (file === 'diplomacy.json') return id === 'attitude.agenda' ? [] : ['NAME'];
  return ['NAME', 'DESC'];
}

function hasText(bundle: unknown, key: string) {
  if (!bundle || typeof bundle !== 'object' || !Object.hasOwn(bundle, key)) return false;
  const value = (bundle as Record<string, unknown>)[key];
  return typeof value === 'string' && value.trim().length > 0;
}

export function checkAuthoring(
  raw: Readonly<Record<string, unknown>>,
  english: Readonly<Record<string, unknown>>,
) {
  const { catalog, files } = readContentInputs(raw);
  const problems = [...catalog.problems, ...checkContentRecords(files, catalog, new Set())];
  for (const [file, rows] of Object.entries(files)) {
    const bundle = englishBundles[file];
    const candidates = bundle ? [english[bundle]] : Object.values(english);
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string') continue;
      const id = row.id;
      const prefix = `ERROR authoring data/rules/${file}: ${id}:`;
      for (const field of englishFields(id, file)) {
        const key = `${id.toUpperCase().replace('.', '_')}_${field}`;
        if (!candidates.some((strings) => hasText(strings, key)))
          problems.push(`${prefix} add English key ${key} to data/i18n/en/${bundle ?? '*.json'}`);
      }
      if (file === 'techs.json' && 'unlocks' in row && Array.isArray(row.unlocks))
        for (const unlock of row.unlocks)
          if (typeof unlock === 'string' && !catalog.ids.has(unlock))
            problems.push(`${prefix} unlocks contains ${unlock}; use a documented content ID`);
    }
  }
  return problems;
}
