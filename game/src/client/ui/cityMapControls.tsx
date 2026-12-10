import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, DistrictTypeId, GameState, validateCommand } from '#rules/api.ts';
import { districtAvailable } from '#rules/api.ts';
import type { CityMapMode, districtTiles } from './cityMap.ts';
import { contentLabel } from './economyChoices.ts';
import { ActionButton } from './actionButton.tsx';

export function CityMapControls({
  mode,
  setMode,
  pinTile,
  city,
  state,
  rules,
  validate,
  onPin,
}: {
  mode: CityMapMode | null;
  setMode(mode: CityMapMode | null): void;
  pinTile: number | null;
  city: GameState['cities'][number];
  state: Readonly<GameState>;
  rules: Ruleset;
  validate(command: Command): ReturnType<typeof validateCommand>;
  onPin(command: Command): void;
}) {
  const types = (rules.order.dist ?? []) as DistrictTypeId[];
  return (
    <section aria-label="City map controls">
      <button
        type="button"
        aria-pressed={mode?.kind === 'purchase'}
        onClick={() => setMode(mode?.kind === 'purchase' ? null : { kind: 'purchase' })}
      >
        Purchase tiles
      </button>{' '}
      <button
        type="button"
        aria-pressed={mode?.kind === 'pin'}
        onClick={() => setMode(mode?.kind === 'pin' ? null : { kind: 'pin' })}
      >
        Pin mode
      </button>{' '}
      <label>
        Place district{' '}
        <select
          value={mode?.kind === 'district' ? mode.id : ''}
          onChange={(event) => {
            const id = types.find((type) => type === event.currentTarget.value);
            setMode(id ? { kind: 'district', id } : null);
          }}
        >
          <option value="">Choose a district</option>
          {types
            .filter((id) => districtAvailable(state, rules, city, id))
            .map((id) => (
              <option key={id} value={id}>
                {contentLabel(id)}
              </option>
            ))}
        </select>
      </label>
      {mode && (
        <button type="button" onClick={() => setMode(null)}>
          Exit map mode
        </button>
      )}
      {mode?.kind === 'pin' && pinTile !== null && (
        <div role="group" aria-label={`Choose pin for tile ${pinTile}`} class="pin-wheel">
          {[
            ...types.filter((id) => id !== 'dist.city_center'),
            ...((rules.order.won ?? []) as Extract<Command, { type: 'SetPin' }>['kind'][]),
          ].map((kind, index, choices) => (
            <span key={kind} style={{ '--pin-angle': `${(index * 360) / choices.length}deg` }}>
              <ActionButton
                action={{ type: 'SetPin', civ: city.owner, tile: pinTile, kind }}
                validate={validate}
                dispatch={onPin}
              >
                {contentLabel(kind!)}
              </ActionButton>
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function PlacementDialog({
  entry,
  close,
  confirm,
}: {
  entry: ReturnType<typeof districtTiles>[number];
  close(): void;
  confirm(skip: boolean): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [skip, setSkip] = useState(false);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  const district = contentLabel(
    entry.command.items[0]!.kind === 'district' ? entry.command.items[0]!.id : '',
  );
  return (
    <dialog ref={dialog} aria-label="Confirm district placement" onCancel={close}>
      <p>
        {entry.buy
          ? `Buy this tile for ${entry.buy.price / 10} gold and place ${district}? `
          : `Place ${district}? `}
        Districts are permanent.
      </p>
      {!entry.buy && (
        <label>
          <input
            type="checkbox"
            checked={skip}
            onChange={(event) => setSkip(event.currentTarget.checked)}
          />{' '}
          Don't ask again
        </label>
      )}{' '}
      <button type="button" onClick={() => confirm(skip)}>
        Confirm
      </button>{' '}
      <button type="button" onClick={close}>
        Cancel
      </button>
    </dialog>
  );
}
