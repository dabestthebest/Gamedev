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

function englishEntries(bundle: unknown): [string, unknown][] {
  return bundle && typeof bundle === 'object' ? Object.entries(bundle) : [];
}

function hasText(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function checkAuthoring(
  raw: Readonly<Record<string, unknown>>,
  english: Readonly<Record<string, unknown>>,
) {
  const { catalog, files } = readContentInputs(raw);
  const problems = [...catalog.problems, ...checkContentRecords(files, catalog, new Set())];
  const empireText = new Map<string, { file: string; value: unknown }>();
  for (const file of Object.keys(english).sort()) {
    if (!file.endsWith('.json') || file.startsWith('.') || file.includes('/')) continue;
    for (const [key, value] of englishEntries(english[file])) empireText.set(key, { file, value });
  }
  for (const [file, rows] of Object.entries(files)) {
    const bundle = englishBundles[file];
    const localText = bundle ? new Map(englishEntries(english[bundle])) : undefined;
    for (const row of rows) {
      if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string') continue;
      const id = row.id;
      const prefix = `ERROR authoring data/rules/${file}: ${id}:`;
      for (const field of englishFields(id, file)) {
        const key = `${id.toUpperCase().replace('.', '_')}_${field}`;
        const effective = empireText.get(key);
        const value = localText ? localText.get(key) : effective?.value;
        const source = localText ? (localText.has(key) ? bundle : undefined) : effective?.file;
        if (!hasText(value) && source)
          problems.push(
            `${prefix} set English key ${key} to nonblank text in data/i18n/en/${source}`,
          );
        else if (!hasText(value))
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
