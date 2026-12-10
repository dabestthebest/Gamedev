import { useEffect, useRef, useState } from 'preact/hooks';
import { religionName } from '#data/religionNames.ts';
import type { Command } from '#rules/api.ts';

type Found = Extract<Command, { type: 'FoundReligion' }>;
type Enhance = Extract<Command, { type: 'EnhanceReligion' }>;
type Choice = Found | Enhance;

const text: Record<string, string> = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, string>>('../../../data/i18n/en/beliefs.json', {
      eager: true,
      import: 'default',
    }),
  ),
);
const label = (id: string, field = 'NAME') =>
  text[id.toUpperCase().replace('.', '_') + '_' + field] ?? id;

export function ReligionPicker({
  choices,
  cityName,
  nameLimit,
  validate,
  close,
  choose,
}: {
  choices: readonly Choice[];
  cityName(id: number): string;
  nameLimit: number;
  validate(command: Choice): { ok: boolean };
  close(): void;
  choose(command: Choice): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [religion, setReligion] = useState('');
  const [city, setCity] = useState('');
  const [name, setName] = useState('');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const foundations = choices.filter((command) => command.type === 'FoundReligion');
  const founding = foundations.length > 0;
  const title = founding ? 'Found a religion' : 'Enhance religion';
  const choice = choices.find(
    (command) =>
      command.beliefs[0] === first &&
      command.beliefs[1] === second &&
      (command.type === 'EnhanceReligion' ||
        (command.religion === religion && String(command.holyCity) === city)),
  );
  const command =
    choice?.type === 'FoundReligion' ? { ...choice, name: name === '' ? null : name } : choice;
  const canConfirm = command !== undefined && validate(command).ok;
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  function selectBelief(
    field: string,
    index: number,
    selected: string,
    select: (value: string) => void,
  ) {
    const options = [...new Set(choices.map(({ beliefs }) => beliefs[index]!))];
    return (
      <p>
        <label>
          {field}{' '}
          <select value={selected} onChange={(event) => select(event.currentTarget.value)}>
            <option value="">Choose…</option>
            {options.map((id) => (
              <option key={id} value={id}>
                {label(id)}
              </option>
            ))}
          </select>
        </label>
        {selected && <span> {label(selected, 'DESC')}</span>}
      </p>
    );
  }
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="religion-picker-title"
      onClose={close}
    >
      <h2 id="religion-picker-title">{title}</h2>
      {founding && (
        <>
          <p>
            <label>
              Religion{' '}
              <select value={religion} onChange={(event) => setReligion(event.currentTarget.value)}>
                <option value="">Choose…</option>
                {[...new Set(foundations.map((command) => command.religion))].map((id) => (
                  <option key={id} value={id}>
                    {religionName(id)}
                  </option>
                ))}
              </select>
            </label>
          </p>
          <p>
            <label>
              Custom name (optional){' '}
              <input
                value={name}
                maxLength={nameLimit}
                onInput={(event) => setName(event.currentTarget.value)}
              />
            </label>
          </p>
          <p>
            <label>
              Holy City{' '}
              <select value={city} onChange={(event) => setCity(event.currentTarget.value)}>
                <option value="">Choose…</option>
                {[...new Set(foundations.map(({ holyCity }) => holyCity))].map((id) => (
                  <option key={id} value={id}>
                    {cityName(id)}
                  </option>
                ))}
              </select>
            </label>
          </p>
        </>
      )}
      {selectBelief(founding ? 'Founder belief' : 'Worship belief', 0, first, setFirst)}
      {selectBelief(founding ? 'Follower belief' : 'Enhancer belief', 1, second, setSecond)}
      <button type="button" onClick={close}>
        Not now
      </button>{' '}
      <button
        type="button"
        disabled={!canConfirm}
        onClick={() => {
          if (canConfirm) choose(command);
        }}
      >
        {title}
      </button>
    </dialog>
  );
}
