import { useEffect, useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import type { SaveRecordMeta } from '#host/persistence/store.ts';
import type { GameSetup, GameSetupInput } from '#rules/api.ts';
import { empireName } from './empireContent.ts';
import { LeaderPersonality } from './leaderPersonality.tsx';
import { matchSeed } from './matchSeed.ts';
import { SaveBrowser } from './saveBrowser.tsx';

interface Props {
  rules: Ruleset;
  openLeader(id: string): void;
  seed: string;
  mapType: GameSetup['mapType'];
  civilization: GameSetup['players'][number]['civType'];
  roster: readonly { id: GameSetup['players'][number]['civType']; name: string }[];
  disabled: boolean;
  records: readonly SaveRecordMeta[];
  defaultName: string;
  persistent: boolean;
  start(
    seed: string,
    mapType: GameSetupInput['mapType'],
    civilization: GameSetupInput['players'][number]['civType'],
  ): void;
  save(): Promise<void>;
  load(id: string): Promise<void>;
  saveNamed(name: string, replace?: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function MatchMenu(props: Props) {
  const [seed, setSeed] = useState(props.seed);
  const [mapType, setMapType] = useState<GameSetupInput['mapType']>(props.mapType);
  const [civilization, setCivilization] = useState<GameSetupInput['players'][number]['civType']>(
    props.civilization,
  );
  useEffect(() => {
    setSeed(props.seed);
    setMapType(props.mapType);
    setCivilization(props.civilization);
  }, [props.seed, props.mapType, props.civilization]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const disabled = pending || props.disabled;
  const leader = props.rules.civs?.[civilization]?.leader;
  async function invoke(action: () => void | Promise<void>) {
    setError('');
    setPending(true);
    try {
      await action();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Action failed.');
    } finally {
      setPending(false);
    }
  }
  return (
    <details class="match-menu">
      <summary>Game menu</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void invoke(() => props.start(matchSeed(seed), mapType, civilization));
        }}
      >
        <label>
          New game seed{' '}
          <input value={seed} onInput={(event) => setSeed(event.currentTarget.value)} />
        </label>
        <label>
          Map type{' '}
          <select
            value={mapType}
            onChange={(event) => setMapType(event.currentTarget.value as GameSetupInput['mapType'])}
          >
            <option value="maptype.continents">Continents</option>
            <option value="maptype.pangaea">Pangaea</option>
            <option value="random">Random</option>
          </select>
        </label>
        <label>
          Civilization{' '}
          <select
            value={civilization}
            onChange={(event) =>
              setCivilization(
                event.currentTarget.value as GameSetupInput['players'][number]['civType'],
              )
            }
          >
            {props.roster.map(({ id, name }) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
            <option value="random">Random</option>
          </select>
        </label>
        <button disabled={disabled}>New Game</button>
        {typeof leader === 'string' && (
          <section aria-label="Selected leader">
            <button type="button" onClick={() => props.openLeader(leader)}>
              Civilopedia: {empireName(leader)}
            </button>
            <LeaderPersonality rules={props.rules} leader={leader} />
          </section>
        )}
      </form>
      <div>
        <button type="button" disabled={disabled} onClick={() => void invoke(props.save)}>
          Quicksave
        </button>
        <button
          type="button"
          disabled={disabled || !props.records.some(({ id }) => id === 'quick')}
          onClick={() => void invoke(() => props.load('quick'))}
        >
          Quickload
        </button>
      </div>
      {props.records.length === 0 && <p>No saved games</p>}
      <SaveBrowser
        records={props.records}
        defaultName={props.defaultName}
        disabled={disabled}
        invoke={(action) => void invoke(action)}
        save={props.saveNamed}
        load={props.load}
        remove={props.remove}
      />
      {!props.persistent && <p>Saves will not persist.</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
