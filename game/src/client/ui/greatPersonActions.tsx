/** @jsxImportSource preact */
import type { Command, GameState, validateCommand } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { contentLabel } from './economyChoices.ts';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';

export function GreatPersonActions({
  state,
  classes,
  cost,
  price,
  civ,
  validate,
  submit,
  unavailable,
}: {
  state: GameState;
  classes: readonly (keyof GameState['greatPeople']['offers'])[];
  cost(person: Extract<Command, { type: 'RecruitGreatPerson' }>['person']): number | undefined;
  price(
    person: Extract<Command, { type: 'PatronizeGreatPerson' }>['person'],
    currency: 'gold' | 'faith',
  ): number;
  civ: number;
  validate(command: Command): ReturnType<typeof validateCommand>;
  submit(command: Command, message: string): void;
  unavailable: string | undefined;
}) {
  return (
    <details>
      <summary>Great People</summary>
      {classes.map((cls) => (
        <section key={cls}>
          <h3>{contentLabel(cls)}</h3>
          <p>
            Banked: <Num value={state.greatPeople.points[civ]?.[cls] ?? 0} unit="T10" />
          </p>
          {(state.greatPeople.offers[cls] ?? []).map((person) => {
            const name = empireName(person);
            return (
              <section key={person} aria-label={name}>
                <h4>{name}</h4>
                <p>Cost: {cost(person)} points</p>
                <ActionButton
                  action={{ type: 'RecruitGreatPerson', civ, person }}
                  validate={validate}
                  unavailable={unavailable}
                  dispatch={(command) => submit(command, `${name} recruited.`)}
                >
                  Recruit
                </ActionButton>{' '}
                <ActionButton
                  action={{ type: 'PassGreatPerson', civ, person }}
                  validate={validate}
                  unavailable={unavailable}
                  dispatch={(command) => submit(command, `Passed on ${name}.`)}
                >
                  Pass
                </ActionButton>{' '}
                {(['gold', 'faith'] as const).map((currency) => (
                  <ActionButton
                    key={currency}
                    action={{ type: 'PatronizeGreatPerson', civ, person, currency }}
                    validate={validate}
                    unavailable={unavailable}
                    dispatch={(command) => submit(command, `${name} patronized.`)}
                  >
                    Patronize: <Num value={price(person, currency)} unit="T10" />{' '}
                    {contentLabel(currency)}
                  </ActionButton>
                ))}
              </section>
            );
          })}
        </section>
      ))}
    </details>
  );
}
