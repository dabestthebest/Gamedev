import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Command, GameState } from '#rules/api.ts';

type Choice = Extract<Command, { type: 'ChooseDedication' }>;
type CivEra = NonNullable<GameState['eras']['civs'][number]>;
type Forecast = Record<Choice['dedications'][number], number>;
const text: Record<string, string> = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, string>>('../../../data/i18n/en/era-moments.json', {
      eager: true,
      import: 'default',
    }),
  ),
);

export function DedicationPicker({
  era,
  forecast,
  choices,
  choose,
  transition,
}: {
  era: CivEra;
  forecast: Forecast;
  choices: readonly Choice[];
  choose(command: Choice): void;
  transition?: ComponentChildren;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  const golden = era.age === 'golden' || era.age === 'heroic';
  const { districts, eurekas, routes, kills, captures } = era.lastTally;
  const totals: Record<keyof Forecast, string> = {
    'ded.monumentality': `${districts} specialty districts`,
    'ded.free_inquiry': `${eurekas} eurekas`,
    'ded.reform_the_coinage': `${routes} new destinations`,
    'ded.to_arms': `${kills} military kills, ${captures} city captures`,
  };
  const command = choices.find(
    ({ dedications }) =>
      dedications.length === selected.length && dedications.every((id) => selected.includes(id)),
  );
  return (
    <dialog
      ref={dialog}
      className="policy-dialog"
      data-ui-id="dedication"
      aria-labelledby="dedication-title"
      onCancel={(event) => event.preventDefault()}
    >
      <h2 id="dedication-title">
        Choose {era.dedicationChoice === 1 ? 'a dedication' : `${era.dedicationChoice} dedications`}
      </h2>
      {transition}
      <p>
        {era.age[0]!.toUpperCase() + era.age.slice(1)} Age · {selected.length} of{' '}
        {era.dedicationChoice} selected
      </p>
      <fieldset>
        <legend>Dedications</legend>
        {(Object.keys(forecast) as (keyof Forecast)[]).map((id) => {
          const key = id.toUpperCase().replace('.', '_');
          const [normal, bonus] = (text[`${key}_DESC`] ?? '').split('; Golden or Heroic: ');
          const name = text[`${key}_NAME`];
          const checked = selected.includes(id);
          return (
            <div key={id}>
              <label>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && selected.length >= era.dedicationChoice}
                  onChange={() =>
                    setSelected(
                      checked ? selected.filter((pick) => pick !== id) : [...selected, id],
                    )
                  }
                />{' '}
                {name}
              </label>
              <p>
                {golden ? (
                  <>
                    {normal}; <strong>Golden or Heroic: {bonus}</strong>
                  </>
                ) : (
                  <>
                    <strong>{normal}</strong>; Golden or Heroic: {bonus}
                  </>
                )}
              </p>
              <p>
                Last era: {totals[id]}, +{forecast[id]} era score
              </p>
            </div>
          );
        })}
      </fieldset>
      <button type="button" disabled={!command} onClick={() => command && choose(command)}>
        Confirm
      </button>
    </dialog>
  );
}
