/** @jsxImportSource preact */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import { strings } from '#client/state/strings.ts';
import { pediaText } from '#client/state/pediaText.ts';
import { contentEntry, empireName } from './empireContent.ts';
import { LeaderPersonality } from './leaderPersonality.tsx';

const groups = {
  TERRAIN_AND_FEATURES: ['ter', 'feat'],
  RESOURCES: ['res'],
  IMPROVEMENTS: ['imp'],
  UNITS: ['unit'],
  PROMOTIONS: ['promo'],
  DISTRICTS: ['dist'],
  BUILDINGS: ['bld'],
  WONDERS: ['won'],
  PROJECTS: ['proj'],
  NATURAL_WONDERS: ['nw'],
  TECHNOLOGIES: ['tech'],
  POLICIES: ['ptree', 'pol'],
  BELIEFS: ['bel'],
  GREAT_PEOPLE: ['gp', 'person'],
  CIVILIZATIONS_AND_LEADERS: ['civ', 'ldr'],
  CITY_STATES: ['cs'],
  ERAS_AND_DEDICATIONS: ['era', 'ded'],
  DIFFICULTY_LEVELS: ['diff'],
};
type Entry = { id: string; name: string; body?: string | undefined; parent?: string | undefined };
type Section = { id: string; entries: Entry[] };
const historyLimit = 50;
const parentField = {
  unit: 'class',
  promo: 'class',
  bld: 'district',
  pol: 'tree',
  person: 'class',
  ldr: 'civ',
};

export function pediaSections(rules: Ruleset, seen: readonly string[]): Section[] {
  const concepts = Object.entries(strings).flatMap(([id, body]) =>
    id.startsWith('PEDIA_CONCEPT_') && !id.endsWith('_TITLE')
      ? [{ id, name: strings[id + '_TITLE'] ?? id, body }]
      : [],
  );
  const sections: Section[] = [{ id: 'CONCEPTS', entries: concepts }];
  for (const [id, categories] of Object.entries(groups)) {
    const entries = categories.flatMap((category) => {
      const ids = [...(rules.order[category] ?? [])];
      if (category === 'tech')
        ids.sort(
          (a, b) =>
            Number(rules.records[a]?.col ?? Infinity) - Number(rules.records[b]?.col ?? Infinity),
        );
      const key = parentField[category as keyof typeof parentField];
      return ids.map((id) => {
        const parent = key ? rules.records[id]?.[key] : undefined;
        return {
          id,
          name: empireName(id),
          parent: typeof parent === 'string' ? parent : undefined,
        };
      });
    });
    const parents = new Set(entries.map((entry) => entry.id));
    const subgroup = new Map<string, Entry[]>();
    for (const entry of entries) {
      if (!entry.parent) continue;
      const peers = subgroup.get(entry.parent) ?? [];
      peers.push(entry);
      subgroup.set(entry.parent, peers);
    }
    sections.push({
      id,
      entries: [
        ...entries
          .filter((entry) => !entry.parent)
          .flatMap((entry) => [entry, ...(subgroup.get(entry.id) ?? [])]),
        ...[...subgroup]
          .filter(([parent]) => !parents.has(parent))
          .flatMap(([, entries]) => entries),
      ],
    });
  }
  sections.push({
    id: 'LESSONS',
    entries: seen.flatMap((lesson) => {
      const id = 'LESSON_' + lesson.toUpperCase();
      const name = strings[id + '_TITLE'];
      return name ? [{ id, name }] : [];
    }),
  });
  return sections;
}

export const pediaSearch = (sections: readonly Section[], search: string) =>
  sections
    .map(({ id, entries }) => ({
      id,
      entries: entries.filter(({ name }) =>
        name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    }))
    .filter(({ entries }) => entries.length);

export interface PediaOptions {
  seen?: readonly string[];
  location?(id: string): number | undefined;
  jump?(tile: number): void;
}

export function useCivilopedia(rules: Ruleset, closeLabel = 'Close', options?: PediaOptions) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState('');
  const [history, setHistory] = useState({ entries: [] as string[], index: -1 });
  const sections = useMemo(() => pediaSections(rules, options?.seen ?? []), [rules, options?.seen]);
  const id = history.entries[history.index];
  const entry = id
    ? sections.flatMap(({ entries }) => entries).find((entry) => entry.id === id)
    : undefined;
  const row = id ? rules.records[id] : undefined;
  const details = id ? contentEntry(rules, id) : undefined;
  const tile = id ? options?.location?.(id) : undefined;
  const choose = (id: string) =>
    setHistory(({ entries, index }) =>
      entries[index] === id
        ? { entries, index }
        : {
            entries: [...entries.slice(0, index + 1), id].slice(-historyLimit),
            index: Math.min(index + 1, historyLimit - 1),
          },
    );
  const move = (offset: number) =>
    setHistory((state) => ({ ...state, index: state.index + offset }));
  const close = () => dialog.current?.close();
  function open(id?: string) {
    if (id) {
      if (
        !sections.some(({ entries }) => entries.some((entry) => entry.id === id)) &&
        !contentEntry(rules, id)
      )
        return;
      choose(id);
      setSearch('');
    }
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  const select = (target: string) => (
    <button type="button" key={target} onClick={() => choose(target)}>
      {empireName(target)}
    </button>
  );
  const related = (value: unknown) =>
    (Array.isArray(value) ? value : [value]).filter(
      (id): id is string => typeof id === 'string' && !!rules.records[id],
    );
  const prereqs = [
    ...new Set([
      ...related(row?.prerequisites ?? row?.requires),
      ...related(row?.belief),
      ...related(row?.civ),
      ...(rules.order.tech ?? []).filter((tech) =>
        related(rules.records[tech]?.unlocks).includes(id ?? ''),
      ),
    ]),
  ];
  const successors = [
    ...new Set([
      ...related(row?.unlocks),
      ...(id
        ? (rules.order.tech ?? []).filter((tech) =>
            related(rules.records[tech]?.prerequisites).includes(id),
          )
        : []),
    ]),
  ];
  function links(label: string, ids: string[]) {
    return (
      ids.length > 0 && (
        <p>
          {label}: {ids.map(select)}
        </p>
      )
    );
  }
  return {
    open,
    view: (
      <dialog
        ref={dialog}
        aria-label="Civilopedia"
        class="empire-entry civilopedia"
        data-ui-id="civilopedia"
      >
        <div class="pedia-heading">
          <h2>Civilopedia</h2>
          <button type="button" onClick={() => move(-1)} disabled={history.index < 1}>
            Back
          </button>
          <button
            type="button"
            onClick={() => move(1)}
            disabled={history.index + 1 >= history.entries.length}
          >
            Forward
          </button>
          <button type="button" onClick={close}>
            {closeLabel}
          </button>
        </div>
        <div class="pedia-columns">
          <nav aria-label="Civilopedia sections">
            <label>
              Search Civilopedia{' '}
              <input
                type="search"
                value={search}
                onInput={(event) => setSearch(event.currentTarget.value)}
              />
            </label>
            {pediaSearch(sections, search).map(({ id, entries }) => (
              <details
                key={id}
                open={
                  search.trim() !== '' ||
                  entries.some((entry) => entry.id === history.entries[history.index])
                    ? true
                    : undefined
                }
              >
                <summary>{strings['PEDIA_SECTION_' + id]}</summary>
                <ul>
                  {entries.map((item) => (
                    <li key={item.id} class={item.parent ? 'pedia-child' : undefined}>
                      <button
                        type="button"
                        aria-current={
                          item.id === history.entries[history.index] ? 'page' : undefined
                        }
                        onClick={() => choose(item.id)}
                      >
                        {item.name}
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
            {!pediaSearch(sections, search).length && <p>No matching entries.</p>}
          </nav>
          <article aria-label="Civilopedia entry">
            <h3>{entry?.name ?? details?.name ?? 'Choose an entry'}</h3>
            {entry?.body && <p>{pediaText(rules, entry.body)}</p>}
            {details?.era && <p>Era: {details.era}</p>}
            {details?.description && <p>{details.description}</p>}
            {id?.startsWith('LESSON_') && (
              <>
                <ol>
                  {[1, 2, 3].flatMap((n) => {
                    const step = strings[id + '_STEP_' + n];
                    return step ? [<li key={n}>{pediaText(rules, step)}</li>] : [];
                  })}
                </ol>
                <button type="button" onClick={() => choose(strings[id + '_PEDIA']!)}>
                  Open in Civilopedia
                </button>
              </>
            )}
            {id?.startsWith('ldr.') && <LeaderPersonality rules={rules} leader={id} />}
            {prereqs.length > 0 && (
              <p>
                <span class="pedia-link-label">
                  Unlocked by: {prereqs.map(empireName).join(', ')}
                </span>
                <span class="pedia-links">{prereqs.map(select)}</span>
              </p>
            )}
            {links('Unlocks', successors)}
            {links('Replaces', related(row?.replaces))}
            {links('Upgrades to', related(row?.upgradesTo))}
            {row && (
              <dl>
                {Object.entries(row).flatMap(([key, value]) =>
                  !['id', 'era', 'name', 'description', 'col', 'row'].includes(key) &&
                  (typeof value === 'number' ||
                    typeof value === 'boolean' ||
                    (typeof value === 'string' && !rules.records[value]))
                    ? [
                        <div key={key}>
                          <dt>{key.replace(/([A-Z])/g, ' $1')}</dt>
                          <dd>{String(value)}</dd>
                        </div>,
                      ]
                    : [],
                )}
              </dl>
            )}
            {tile !== undefined && options?.jump && (
              <button
                type="button"
                onClick={() => {
                  close();
                  options.jump!(tile);
                }}
              >
                Show on map
              </button>
            )}
          </article>
        </div>
      </dialog>
    ),
  };
}
