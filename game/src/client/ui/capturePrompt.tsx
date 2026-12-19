import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { captureLoyaltyPreview, Command } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { Num } from './num.tsx';

type Resolve = Extract<Command, { type: 'ResolveCapture' }>;

interface Props {
  lesson?: ComponentChildren;
  city: number;
  civ: number;
  name: string;
  population: number;
  founder: string;
  loyalty: ReturnType<typeof captureLoyaltyPreview>;
  minimized: boolean;
  minimize(value: boolean): void;
  resolve(command: Resolve): void;
  validate: Parameters<typeof ActionButton>[0]['validate'];
}

export function CapturePrompt(props: Props) {
  const { city, civ, name, population, founder, loyalty, minimized, minimize, resolve, validate } =
    props;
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
        Resolve {name}
      </button>
      <dialog
        ref={dialog}
        class="policy-dialog"
        data-ui-id="captureChoice"
        aria-labelledby="capture-title"
        onCancel={(event) => {
          event.preventDefault();
          minimize(true);
        }}
      >
        {props.lesson}
        <h2 id="capture-title">Resolve the capture of {name}</h2>
        <p>Population: {population}</p>
        <div data-capture-keep>
          <ActionButton
            action={{ type: 'ResolveCapture', civ, city, choice: 'keep' }}
            validate={validate}
            dispatch={() => resolve({ type: 'ResolveCapture', civ, city, choice: 'keep' })}
          >
            Keep
          </ActionButton>
          {loyalty && (
            <p>
              Loyalty: <Num unit="T10" value={loyalty.start} />. Loyalty change estimate from known
              cities, per turn: <Num unit="T10" value={loyalty.changeGarrisoned} /> with a garrison,{' '}
              <Num unit="T10" value={loyalty.changeUngarrisoned} /> without.
              {loyalty.turnsToRevoltUngarrisoned !== null &&
                ` Estimated revolt in ${loyalty.turnsToRevoltUngarrisoned} turns without a garrison.`}
            </p>
          )}
        </div>
        <div>
          <ActionButton
            action={{ type: 'ResolveCapture', civ, city, choice: 'raze' }}
            validate={validate}
            unavailable={
              validate({ type: 'ResolveCapture', civ, city, choice: 'raze' }).ok
                ? undefined
                : 'This city is protected from razing.'
            }
            dispatch={() => resolve({ type: 'ResolveCapture', civ, city, choice: 'raze' })}
          >
            Raze
          </ActionButton>
          <p>Destroy the city and remove its improvements.</p>
        </div>
        <div>
          <ActionButton
            action={{ type: 'ResolveCapture', civ, city, choice: 'liberate' }}
            validate={validate}
            unavailable={
              validate({ type: 'ResolveCapture', civ, city, choice: 'liberate' }).ok
                ? undefined
                : 'The original founder is not eligible to receive this city.'
            }
            dispatch={() => resolve({ type: 'ResolveCapture', civ, city, choice: 'liberate' })}
          >
            Liberate
          </ActionButton>
          <p>Return the city to {founder}.</p>
        </div>
      </dialog>
    </>
  );
}
