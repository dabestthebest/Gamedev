import { useEffect, useRef, useState } from 'preact/hooks';
import type { Command } from '#rules/api.ts';

type Choice = Extract<Command, { type: 'FoundPantheon' }>;
const text: Record<string, string> = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, string>>('../../../data/i18n/en/beliefs.json', {
      eager: true,
      import: 'default',
    }),
  ),
);

export function PantheonPicker({
  choices,
  faith,
  cost,
  close,
  choose,
}: {
  choices: readonly Choice[];
  faith: number;
  cost: number;
  close(): void;
  choose(command: Choice): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<Choice['belief']>();
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  const choice = choices.find(({ belief }) => belief === selected);
  return (
    <dialog ref={dialog} class="policy-dialog" aria-labelledby="pantheon-title" onClose={close}>
      <h2 id="pantheon-title">Choose a pantheon</h2>
      <p>
        {faith / 10} Faith available · {cost / 10} Faith to found
      </p>
      <fieldset>
        <legend>Available beliefs</legend>
        {choices.map(({ belief }) => {
          const key = belief.toUpperCase().replace('.', '_');
          return (
            <p key={belief}>
              <label>
                <input
                  type="radio"
                  name="pantheon"
                  checked={selected === belief}
                  onChange={() => setSelected(belief)}
                />{' '}
                <strong>{text[`${key}_NAME`]}</strong>
                <br />
                {text[`${key}_DESC`]}
              </label>
            </p>
          );
        })}
      </fieldset>
      <button type="button" onClick={close}>
        Not now
      </button>{' '}
      <button type="button" disabled={!choice} onClick={() => choice && choose(choice)}>
        Found pantheon
      </button>
    </dialog>
  );
}
