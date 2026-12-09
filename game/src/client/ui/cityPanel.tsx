import { useRef, useState } from 'preact/hooks';
import { cityYields } from '#rules/api.ts';
import type { createContext, Command, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { contentLabel } from './economyChoices.ts';
import { contentEntry } from './empireContent.ts';
import { Num } from './num.tsx';

type City = GameState['cities'][number];
type Tab = 'Overview' | 'Citizens' | 'Buildings';

export const cityName = (city: City) =>
  city.customName ?? (city.nameKey === 'CITY_NAME_GENERIC' ? 'Colony' : city.nameKey) ?? 'City';

interface Props {
  city: City;
  state: Readonly<GameState>;
  yields: ReturnType<typeof cityYields>;
  context: ReturnType<typeof createContext<Ruleset>>;
  disabled: boolean;
  position: number;
  count: number;
  close(): void;
  step(offset: number): void;
  submit(command: Command, message: string): void;
}

export function CityPanel({
  city,
  state,
  yields,
  context,
  disabled,
  position,
  count,
  close,
  step,
  submit,
}: Props) {
  const [tab, setTab] = useState<Tab>('Overview');
  const [name, setName] = useState(() => cityName(city));
  const [entry, setEntry] = useState<ReturnType<typeof contentEntry>>();
  const civilopedia = useRef<HTMLDialogElement>(null);
  const districts = Object.values(state.districts.byTile).filter(({ city: id }) => id === city.id);
  return (
    <section aria-label="City screen" class="economy-panel">
      <header>
        <button type="button" disabled={count < 2} onClick={() => step(-1)}>
          Previous city
        </button>
        <h2>
          {state.civs[city.owner]?.capital === city.id && '★ '}
          {cityName(city)}
        </h2>
        <button type="button" disabled={count < 2} onClick={() => step(1)}>
          Next city
        </button>
        <button type="button" onClick={close}>
          Close city
        </button>
      </header>
      <p>
        City {position + 1} of {count} · Population {city.population}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit({ type: 'RenameCity', civ: city.owner, city: city.id, name }, 'City renamed.');
        }}
      >
        <label>
          City name <input value={name} onInput={(event) => setName(event.currentTarget.value)} />
        </label>{' '}
        <button disabled={disabled} type="submit">
          Rename
        </button>
      </form>
      <nav aria-label="City tabs">
        {(['Overview', 'Citizens', 'Buildings'] as const).map((value) => (
          <button
            type="button"
            key={value}
            aria-pressed={value === tab}
            onClick={() => setTab(value)}
          >
            {value}
          </button>
        ))}
      </nav>
      {tab === 'Overview' && (
        <div class="city-yields" aria-label="City yields">
          {Object.entries(yields).map(([kind, line]) => (
            <Num
              key={kind}
              label={contentLabel(kind)}
              value={line}
              explainCity={(id) =>
                state.cities[id]?.owner === city.owner
                  ? cityYields(state, context, state.cities[id]!)[kind as keyof typeof yields]
                  : undefined
              }
              openSource={(id) => {
                const source = contentEntry(context.rules, id);
                if (!source) return;
                setEntry(source);
                civilopedia.current?.showModal();
              }}
            />
          ))}
          <p>
            Stored food: {city.food / 10} · City HP: {city.hp} · Walls: {city.wallHp}
          </p>
          <dialog ref={civilopedia} aria-label="Civilopedia" class="empire-entry">
            {entry && (
              <>
                <h2>{entry.name}</h2>
                {entry.era && <p>{entry.era}</p>}
                {entry.description && <p>{entry.description}</p>}
                {entry.unlockedBy.length > 0 && <p>Unlocked by: {entry.unlockedBy.join(', ')}</p>}
              </>
            )}
            <button type="button" onClick={() => civilopedia.current?.close()}>
              Close
            </button>
          </dialog>
        </div>
      )}
      {tab === 'Citizens' && (
        <section aria-label="Citizen assignments">
          <p>
            Focus: {contentLabel(city.focus)} · {city.locked.length} of {city.population} locked
          </p>
          {city.worked.length ? (
            <ul>
              {city.worked.map((tile) => (
                <li key={tile}>
                  Tile {tile}
                  {city.locked.includes(tile) ? ' (locked)' : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p>No worked tiles.</p>
          )}
        </section>
      )}
      {tab === 'Buildings' && (
        <section aria-label="City buildings">
          {districts.map(({ tile, type, buildings }) => (
            <div key={tile}>
              <h3>{contentLabel(type)}</h3>
              {buildings.length ? (
                <ul>
                  {buildings.map(({ id, pillaged }) => (
                    <li key={id}>
                      {contentLabel(id)}
                      {pillaged ? ' (pillaged)' : ''}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No buildings.</p>
              )}
            </div>
          ))}
        </section>
      )}
    </section>
  );
}
