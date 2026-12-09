import { useEffect, useState } from 'preact/hooks';
import type { SaveRecordMeta } from '#host/persistence/store.ts';
import type { GameSetup } from '#rules/api.ts';
import { matchSeed } from './matchSeed.ts';
import { SaveBrowser } from './saveBrowser.tsx';

interface Props {
  seed: string;
  mapType: GameSetup['mapType'];
  disabled: boolean;
  records: readonly SaveRecordMeta[];
  defaultName: string;
  persistent: boolean;
  start(seed: string, mapType: GameSetup['mapType']): void;
  save(): Promise<void>;
  load(id: string): Promise<void>;
  saveNamed(name: string, replace?: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function MatchMenu(props: Props) {
  const [seed, setSeed] = useState(props.seed);
  const [mapType, setMapType] = useState(props.mapType);
  useEffect(() => {
    setSeed(props.seed);
    setMapType(props.mapType);
  }, [props.seed, props.mapType]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const disabled = pending || props.disabled;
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
          void invoke(() => props.start(matchSeed(seed), mapType));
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
            onChange={(event) =>
              setMapType(
                event.currentTarget.value === 'maptype.pangaea'
                  ? 'maptype.pangaea'
                  : 'maptype.continents',
              )
            }
          >
            <option value="maptype.continents">Continents</option>
            <option value="maptype.pangaea">Pangaea</option>
          </select>
        </label>
        <button disabled={disabled}>New Game</button>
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
