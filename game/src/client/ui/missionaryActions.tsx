import { useEffect, useRef, useState } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState, promiseBreaks, validateCommand } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { cityName } from './cityPanel.tsx';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';

type Spread = Extract<Command, { type: 'SpreadReligion' }>;

export function MissionaryActions({
  unit,
  state,
  rules,
  targets,
  breaks,
  leaderName,
  validate,
  unavailable,
  spread,
}: {
  unit: GameState['units'][number];
  state: Readonly<GameState>;
  rules: Ruleset;
  targets: readonly Spread[];
  breaks(command: Spread): ReturnType<typeof promiseBreaks>;
  leaderName(id: number): string;
  validate(command: Command): ReturnType<typeof validateCommand>;
  unavailable: string | undefined;
  spread(command: Spread): void;
}) {
  const [picking, setPicking] = useState(false);
  const [selected, select] = useState<Spread>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (picking && !dialog.current?.open) dialog.current?.showModal();
  }, [picking]);
  const close = () => {
    select(undefined);
    setPicking(false);
  };
  const promises = selected ? breaks(selected) : [];
  const carried = state.religion.missionaries[unit.id];
  const religion = carried && state.religion.religions[carried.religion];
  return (
    <section aria-label="Missionary actions">
      {religion && (
        <p>
          {religion.customName ?? empireName(religion.id)} · Charges: <Num value={unit.charges} /> ·
          Strength: <Num value={carried.strength} />%
        </p>
      )}
      <button
        data-ui-id="spreadReligion"
        type="button"
        disabled={!!unavailable}
        onClick={() => setPicking(true)}
      >
        Spread religion
      </button>
      {picking && (
        <dialog
          ref={dialog}
          class="policy-dialog"
          aria-label={selected ? 'Break a promise?' : 'Spread religion'}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <h2>{selected ? 'Break a promise?' : 'Spread religion'}</h2>
          {selected ? (
            <>
              {promises.map(({ asker, promise }) => (
                <p key={asker}>
                  This breaks your promise to {leaderName(asker)}: {empireName(promise)}. Grievance
                  +<Num value={rules.constants.DIP!.G_PROMISE_BROKEN!} unit="T10" />, attitude{' '}
                  <Num value={Number(rules.records['attitude.broke_promise']?.value)} unit="T10" />{' '}
                  (Broke a promise).
                </p>
              ))}
              <ActionButton
                action={selected}
                validate={validate}
                unavailable={unavailable}
                dispatch={() => {
                  close();
                  spread(selected);
                }}
              >
                Break the promise
              </ActionButton>
            </>
          ) : targets.length ? (
            targets.map((command) => (
              <ActionButton
                key={command.city}
                action={command}
                validate={validate}
                unavailable={unavailable}
                dispatch={() => {
                  if (breaks(command).length) select(command);
                  else {
                    close();
                    spread(command);
                  }
                }}
              >
                {cityName(state.cities[command.city]!)}
              </ActionButton>
            ))
          ) : (
            <p>{unit.moves ? 'No eligible city in range.' : 'No movement left this turn.'}</p>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
        </dialog>
      )}
    </section>
  );
}
