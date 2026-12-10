import { useEffect, useRef, useState } from 'preact/hooks';
import {
  cityStateBonuses,
  envoyTiers,
  influenceRate,
  levyPrice,
  relationship,
  suzerainMargin,
  suzerainOf,
  turnsToNextEnvoy,
  warTargets,
} from '#rules/api.ts';
import type { Command, GameState, createContext, validateCommand } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { ActionButton } from './actionButton.tsx';
import { CityStateBonuses } from './cityStateBonuses.tsx';
import { empireName } from './empireContent.ts';
import { formatNum, Num } from './num.tsx';

type Props = {
  state: Readonly<GameState>;
  ctx: ReturnType<typeof createContext<Ruleset>>;
  civ: number;
  leaderName(id: number): string;
  validate(command: Command): ReturnType<typeof validateCommand>;
  submit(command: Command, message: string): void;
  close(): void;
};

const refusals: Record<string, string> = {
  ERR_CS_AT_WAR: 'You cannot send envoys while at war.',
  ERR_CS_NOT_ENOUGH_ENVOYS: 'Choose a whole number of envoys from your unspent pool.',
  ERR_CS_LEVY_NOT_SUZERAIN: 'Only the suzerain can levy this military.',
  ERR_CS_LEVY_UNAVAILABLE: 'This military is already levied or on cooldown.',
  ERR_CS_LEVY_NO_UNITS: 'This city-state has no military units to levy.',
  ERR_CS_LEVY_GOLD: 'You do not have enough gold to levy this military.',
};

export function CityStateActions({ state, ctx, civ, leaderName, validate, submit, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [sendTo, setSendTo] = useState<number>();
  const [count, setCount] = useState(1);
  const rules = ctx.rules;
  const constants = rules.constants.CS!;
  const { unspent = 0, points = 0 } = state.cityStates.influence[civ] ?? {};
  const next = turnsToNextEnvoy(state, ctx, civ);
  const known = (id: number) => relationship(state, rules, civ, id);
  const publicName = (id: number) =>
    id === civ ? 'You' : known(id) ? leaderName(id) : 'Unmet civilization';
  const action = (command: Command, label: string, message: string, ariaLabel?: string) => {
    const result = validate(command);
    return (
      <ActionButton
        action={command}
        validate={validate}
        unavailable={result.ok ? undefined : refusals[result.reason]}
        label={ariaLabel ?? label}
        dispatch={(action) => {
          setSendTo(undefined);
          submit(action, message);
        }}
      >
        {label}
      </ActionButton>
    );
  };
  useEffect(() => {
    const panel = dialog.current;
    const trigger = document.activeElement;
    panel?.showModal();
    panel?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    return () => {
      panel?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="city-states-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="city-states-title" tabIndex={-1}>
        City-states
      </h2>
      <p>Unspent envoys: {unspent}</p>
      <p>
        Influence: <Num value={points} unit="T10" /> /{' '}
        <Num value={constants.CS_ENVOY_COST!} unit="T10" />; +
        <Num label="Rate" value={influenceRate(state, ctx, civ)} /> per turn
      </p>
      {next !== null && (
        <p>
          Next envoy in {next} {next === 1 ? 'turn' : 'turns'}
        </p>
      )}
      {state.civs.flatMap(({ id, alive, kind }) => {
        const status = known(id);
        const record = state.cityStates.states[id];
        if (kind !== 'cityState' || !alive || !record || !status) return [];
        const name = empireName(record.type);
        const suzerain = suzerainOf(state, id);
        const margin = suzerainMargin(state, rules, id, civ);
        const ownQuest = record.quests[civ];
        const one = { type: 'SendEnvoy', civ, cityState: id, count: 1 } as const;
        const canSend = validate(one).ok;
        const levy = { type: 'LevyMilitary', civ, cityState: id } as const;
        const price = levyPrice(state, ctx, id);
        const bonuses = cityStateBonuses(state, ctx, civ, id);
        return [
          <section key={id} aria-label={name}>
            <h3>
              {name} — {String(rules.records[record.type]?.type ?? 'City-state')}
            </h3>
            <p>
              {warTargets(state, id).includes(civ) ? 'At war' : 'At peace'}; suzerain:{' '}
              {suzerain === null ? 'none' : publicName(suzerain)}
            </p>
            <p>
              Envoys: {record.envoys[civ] ?? 0}; tiers unlocked: {envoyTiers(state, rules, civ, id)}{' '}
              / 3
            </p>
            {bonuses && <CityStateBonuses bonuses={bonuses} />}
            <ul aria-label="Foreign envoys">
              {state.civs
                .filter((seat) => seat.kind === 'major' && seat.alive && seat.id !== civ)
                .map((seat) => (
                  <li key={seat.id}>
                    {publicName(seat.id)}: {record.envoys[seat.id] ?? 0}
                  </li>
                ))}
            </ul>
            <p>
              {margin.suzerain
                ? margin.margin === 0
                  ? 'Suzerain, holding the tie'
                  : `Suzerain by ${margin.margin}`
                : `${margin.margin} more ${margin.margin === 1 ? 'envoy' : 'envoys'} to become suzerain`}
            </p>
            {ownQuest && (
              <p>
                Quest: {empireName(ownQuest.kind)}
                {ownQuest.target ? ` — ${empireName(ownQuest.target)}` : ''} (
                {Math.max(0, ownQuest.issued + constants.CS_QUEST_MAX_TURNS! - state.meta.turn)}{' '}
                turns left)
              </p>
            )}
            {action(one, '+1', `Envoy sent to ${name}.`, 'Send one envoy')}{' '}
            <button
              type="button"
              aria-label="Send multiple envoys"
              disabled={!canSend}
              aria-expanded={sendTo === id}
              onClick={() => {
                setCount(1);
                setSendTo(sendTo === id ? undefined : id);
              }}
            >
              +N
            </button>
            {sendTo === id && canSend && (
              <div>
                <label>
                  Envoys to send{' '}
                  <input
                    type="number"
                    min="1"
                    max={unspent}
                    step="1"
                    value={count}
                    onInput={(event) => setCount(event.currentTarget.valueAsNumber)}
                  />
                </label>
                {action({ ...one, count }, 'Send envoys', `Envoys sent to ${name}.`)}
              </div>
            )}
            <p>
              <Num label="Levy price" value={price} /> gold; lasts {constants.CS_LEVY_TURNS} turns
            </p>
            {record.levy ? (
              <p>Levy active: {Math.max(0, record.levy.until - state.meta.turn)} turns left</p>
            ) : (
              record.levyReadyTurn > state.meta.turn && (
                <p>Levy available in {record.levyReadyTurn - state.meta.turn} turns</p>
              )
            )}
            {action(
              levy,
              `Levy military (${formatNum('T10', price.total)} gold)`,
              `Military levied from ${name}.`,
            )}
          </section>,
        ];
      })}
      <button type="button" onClick={close}>
        Close city-states
      </button>
    </dialog>
  );
}
