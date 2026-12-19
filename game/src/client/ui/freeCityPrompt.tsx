import { useEffect, useRef } from 'preact/hooks';
import type { Command } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { contentLabel } from './economyChoices.ts';
import { Num } from './num.tsx';

type Answer = Extract<Command, { type: 'AnswerFreeCity' }>;

interface Props {
  civ: number;
  city: number;
  name: string;
  population: number;
  districts: string[];
  buildings: string[];
  wonders: string[];
  change: Parameters<typeof Num>[0]['value'];
  minimized: boolean;
  minimize(value: boolean): void;
  answer(command: Answer): void;
  validate: Parameters<typeof ActionButton>[0]['validate'];
}

export function FreeCityPrompt(props: Props) {
  const { civ, city, name, population, minimized, minimize, answer, validate } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const jump = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const modal = dialog.current;
    if (minimized) {
      modal?.close();
      jump.current?.focus();
    } else if (modal && !modal.open) {
      modal.showModal();
    }
  }, [minimized]);
  return (
    <>
      <button ref={jump} class="action" type="button" onClick={() => minimize(false)}>
        Answer {name}
      </button>
      <dialog
        ref={dialog}
        class="policy-dialog"
        data-ui-id="freeCityOffer"
        aria-labelledby="free-city-title"
        onCancel={(event) => {
          event.preventDefault();
          minimize(true);
        }}
      >
        <h2 id="free-city-title">The Free City of {name} offers to join you</h2>
        <p>Population: {population}</p>
        {(
          [
            ['Districts', props.districts],
            ['Buildings', props.buildings],
            ['Wonders', props.wonders],
          ] as const
        ).map(([label, ids]) => (
          <p key={label}>
            {label}: {ids.map(contentLabel).join(', ') || 'None'}
          </p>
        ))}
        <p>If you reject this offer, this city will never join you.</p>
        {[true, false].map((accept) => (
          <ActionButton
            key={String(accept)}
            action={{ type: 'AnswerFreeCity', city, civ, accept }}
            validate={validate}
            dispatch={(command) => {
              if (command.type === 'AnswerFreeCity') answer(command);
            }}
          >
            {accept ? 'Accept' : 'Reject'}
          </ActionButton>
        ))}
        <Num label="Loyalty change per turn" value={props.change} />
      </dialog>
    </>
  );
}
