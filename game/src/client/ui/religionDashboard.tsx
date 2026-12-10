/** @jsxImportSource preact */
import { useEffect, useRef } from 'preact/hooks';
import type { religionDashboard, validateCommand } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { empireDescription, empireName } from './empireContent.ts';
import { Num } from './num.tsx';

type View = ReturnType<typeof religionDashboard>;
type Purchase = View['purchases'][number]['command'];

export function ReligionDashboard({
  view,
  civ,
  civName,
  cityName,
  colour,
  validate,
  unavailable,
  close,
  pantheon,
  religion,
  founding,
  buy,
}: {
  view: View;
  civ: number;
  civName(id: number): string;
  cityName(id: number): string;
  colour(id: string): string;
  validate(command: Purchase): ReturnType<typeof validateCommand>;
  unavailable: string | undefined;
  close(): void;
  pantheon: (() => void) | undefined;
  religion: (() => void) | undefined;
  founding: boolean;
  buy(command: Purchase, item: string): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  const founderName = (id: number | null) =>
    id === civ ? 'You' : id === null ? 'Unknown civilization' : civName(id);
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="religion-dashboard-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="religion-dashboard-title">Religion dashboard</h2>
      <button type="button" onClick={close}>
        Close religion dashboard
      </button>
      <p>
        Faith: <Num value={view.faith} unit="T10" /> · Per turn:{' '}
        <Num value={view.income} unit="T10" />
      </p>
      <details>
        <summary>Faith income breakdown</summary>
        <ul>
          {view.cityParts.map(({ city, value }) => (
            <li key={city}>
              {cityName(city)}: <Num label="Faith" value={value} />
            </li>
          ))}
          {view.civParts.map(({ label, value }, index) => (
            <li key={index}>
              {empireName(label)}: <Num value={value} unit="T10" />
            </li>
          ))}
          {view.conversion > 0 && (
            <li>
              Great Person points converted: <Num value={view.conversion} unit="T10" />
            </li>
          )}
        </ul>
      </details>
      <h3>Founded religions</h3>
      {!view.religions.length && <p>No religions founded yet.</p>}
      {religion && (
        <button type="button" onClick={religion}>
          {founding ? 'Found a religion' : 'Enhance religion'}
        </button>
      )}
      {view.religions.map(({ id, name, founder, holyCity, beliefs, following }) => (
        <section key={id}>
          <h4>
            <span aria-hidden="true" style={{ color: colour(id) }}>
              ◆
            </span>{' '}
            {name ?? empireName(id)}
          </h4>
          <p>
            Founder: {founderName(founder)} · Holy City:{' '}
            {holyCity?.customName ??
              (holyCity?.nameKey === 'CITY_NAME_GENERIC' ? 'Colony' : holyCity?.nameKey) ??
              'Unknown city'}
          </p>
          <p>Known cities following: {following}</p>
          <ul>
            {beliefs.map((belief) => (
              <li key={belief}>
                <strong>{empireName(belief)}</strong> {empireDescription(belief)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <h3>Great Prophet race</h3>
      <p>
        {view.slots} of {view.maxSlots} religion slots left
      </p>
      {view.cost !== null && <p>Next Prophet: {view.cost} points</p>}
      <ul>
        {view.prophetRace.map(({ civ: owner, points }) => (
          <li key={owner}>
            {founderName(owner)}: <Num value={points} unit="T10" /> points
          </li>
        ))}
      </ul>
      <h3>Pantheons</h3>
      {pantheon && (
        <button type="button" onClick={pantheon}>
          Choose a pantheon
        </button>
      )}
      {!view.pantheons.length && <p>No known pantheons.</p>}
      <ul>
        {view.pantheons.map(({ civ: owner, belief }) => (
          <li key={owner}>
            {founderName(owner)}: {empireName(belief)}
          </li>
        ))}
      </ul>
      <h3>Faith purchases</h3>
      {!view.purchases.length && <p>No eligible Faith purchases.</p>}
      {view.purchases.map(({ command, item, price }) => (
        <p key={JSON.stringify(command)}>
          <ActionButton
            action={command}
            validate={validate}
            unavailable={unavailable}
            dispatch={() => buy(command, item)}
          >
            Buy {empireName(item)} in {cityName(command.city)} · <Num value={price} unit="T10" />{' '}
            Faith
          </ActionButton>
        </p>
      ))}
    </dialog>
  );
}
