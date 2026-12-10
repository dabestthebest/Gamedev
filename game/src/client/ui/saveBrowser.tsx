import { useState } from 'preact/hooks';
import type { SaveRecordMeta } from '#host/persistence/store.ts';
import { Num } from './num.tsx';

const maxNameLength = 40;

interface Props {
  records: readonly SaveRecordMeta[];
  defaultName: string;
  disabled: boolean;
  invoke(action: () => void | Promise<void>): void;
  save(name: string, replace?: string): Promise<void>;
  load(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export function SaveBrowser({ records, defaultName, disabled, invoke, save, load, remove }: Props) {
  const [name, setName] = useState<string>();
  const value = name ?? defaultName;
  return (
    <details>
      <summary>Save browser</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void invoke(async () => {
            const trimmed = value.trim();
            if (!trimmed || trimmed.length > maxNameLength)
              throw new Error('Enter a save name of 1–40 characters.');
            const existing = records.find(
              ({ kind, meta }) => kind === 'named' && meta.name === trimmed,
            );
            if (existing && !window.confirm(`Overwrite “${trimmed}”?`)) return;
            await save(trimmed, existing?.id);
            setName(undefined);
          });
        }}
      >
        <label>
          Save name{' '}
          <input
            value={value}
            maxLength={maxNameLength}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </label>
        <button disabled={disabled}>Save game</button>
      </form>
      {records.length > 0 && (
        <ul aria-label="Saved games">
          {records.map(({ id, kind, meta }) => (
            <li key={id}>
              <span>
                {meta.name} · {kind} · Turn <Num value={meta.turn} /> · Seed {meta.seed}{' '}
              </span>
              <button type="button" disabled={disabled} onClick={() => invoke(() => load(id))}>
                Load {meta.name}
              </button>{' '}
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (window.confirm(`Delete “${meta.name}”?`)) invoke(() => remove(id));
                }}
              >
                Delete {meta.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
