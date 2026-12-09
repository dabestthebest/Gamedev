import { useState } from 'preact/hooks';
import { matchSeed } from './matchSeed.ts';

interface Props {
  seed: string;
  disabled: boolean;
  hasSave: boolean;
  persistent: boolean;
  start(seed: string): void;
  save(): Promise<void>;
  load(): Promise<void>;
}

export function MatchMenu(props: Props) {
  const [seed, setSeed] = useState(props.seed);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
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
          void invoke(() => props.start(matchSeed(seed)));
        }}
      >
        <label>
          New game seed{' '}
          <input value={seed} onInput={(event) => setSeed(event.currentTarget.value)} />
        </label>
        <button disabled={pending || props.disabled}>New Game</button>
      </form>
      <div>
        <button
          type="button"
          disabled={pending || props.disabled}
          onClick={() => void invoke(props.save)}
        >
          Quicksave
        </button>
        <button
          type="button"
          disabled={pending || props.disabled || !props.hasSave}
          onClick={() => void invoke(props.load)}
        >
          Quickload
        </button>
      </div>
      {!props.hasSave && <p>No saved games</p>}
      {!props.persistent && <p>Saves will not persist.</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
