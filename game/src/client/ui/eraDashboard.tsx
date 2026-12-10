import { useEffect, useRef } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import {
  ageLoyaltyPct,
  eraConstant,
  eraScoreBreakdown,
  eraTimeline,
  eraTurnsLeft,
  lifetimeEraScore,
  projectedAge,
  publicAvailableMoments,
  thresholdBreakdown,
} from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import type { createContext } from '#rules/api.ts';
import { empireDescription, empireName as name } from './empireContent.ts';
const ageName = (age: string) => `${age[0]!.toUpperCase()}${age.slice(1)} Age`;

type View = {
  state: Readonly<GameState>;
  ctx: ReturnType<typeof createContext<Ruleset>>;
  civ: number;
};

export function eraStatus({ state, ctx, civ }: View) {
  const data = state.eras.civs[civ];
  if (!data) return '';
  const age = projectedAge(state, ctx, civ);
  const turns = eraTurnsLeft(state, ctx);
  return [
    `${data.score}${data.goldenAt === null ? '' : ` / ${data.goldenAt}`}`,
    ...(age ? [`Projected ${ageName(age)}`] : []),
    ...(turns === null ? [] : [`${turns} turns left`]),
  ].join(' · ');
}

type Breakdown = NonNullable<
  | ReturnType<typeof eraScoreBreakdown>
  | NonNullable<ReturnType<typeof thresholdBreakdown>>['darkBelow']
>;

function BreakdownList({ title, breakdown }: { title: string; breakdown: Breakdown }) {
  return (
    <section>
      <h3>
        {title}: {breakdown.total}
      </h3>
      <ul>
        {breakdown.parts.map(({ label, value, params }) => {
          const era = 'era' in params && typeof params.era === 'string' ? name(params.era) : '';
          const count = 'count' in params ? params.count : undefined;
          const description =
            label === 'BD_ERA_CARRY'
              ? `Carried over from ${era}`
              : label === 'BD_ERA_THRESHOLD_BASE'
                ? `Base (${era})`
                : label === 'BD_ERA_THRESHOLD_CITIES'
                  ? `Cities at era start (${count})`
                  : label === 'BD_ERA_AFTER_DARK'
                    ? 'After a Dark Age'
                    : label === 'BD_ERA_AFTER_GOLDEN'
                      ? 'After a Golden Age'
                      : `${name(label)} (×${count})`;
          return (
            <li key={label}>
              {description}: {value}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Rivals({
  timeline,
  civ,
  civName,
}: {
  timeline: ReturnType<typeof eraTimeline>;
  civ: number;
  civName(id: number): string;
}) {
  const rivals = timeline.civs.filter(({ civ: id }) => id !== civ);
  return (
    <section>
      <h3>Known civilizations</h3>
      {rivals.length ? (
        <ul>
          {rivals.map(({ civ: id, era, age }) => (
            <li key={id}>
              {civName(id)}: {name(era)}
              {age && ` · ${ageName(age)}`}
            </li>
          ))}
        </ul>
      ) : (
        <p>No known rivals.</p>
      )}
    </section>
  );
}

export function EraTransition({
  state,
  ctx,
  civ,
  civName,
}: View & { civName(id: number): string }) {
  const data = state.eras.civs[civ];
  const entry = data?.ages.at(-1);
  if (!data || !entry || entry.era !== state.eras.world || entry.score === null) return null;
  return (
    <section aria-label="Era transition">
      <h3>Entering the {name(entry.era)} Era</h3>
      <p>
        Your score {entry.score}: Dark below {entry.darkBelow}, Golden at {entry.goldenAt}.
      </p>
      <p>
        {ageName(entry.age)} · Loyalty pressure {ageLoyaltyPct(state, ctx, civ)}% · Carry{' '}
        {data.carry}
      </p>
      {data.darkBelow !== null && (
        <p>
          New thresholds: Dark below {data.darkBelow}, Golden at {data.goldenAt}.
        </p>
      )}
      <Rivals timeline={eraTimeline(state, ctx, civ)} civ={civ} civName={civName} />
    </section>
  );
}

function forecast(state: Readonly<GameState>, rules: Ruleset) {
  const { world, worldSince, countdown } = state.eras;
  if (countdown) return `${name(countdown.era)} Era begins on turn ${countdown.startsTurn}.`;
  const eras = rules.order.era ?? [];
  const next = eras[eras.indexOf(world) + 1];
  const min = eraConstant(rules, world, 'minTurns');
  const max = eraConstant(rules, world, 'maxTurns');
  if (!next || min === undefined || max === undefined) return 'Final world era.';
  return `If at least half of the living major civilizations reach the ${name(next)} Era, it can begin as early as turn ${worldSince + min}. The new era begins by turn ${worldSince + max} even if fewer qualify.`;
}

export function EraDashboard({
  state,
  ctx,
  civ,
  civName,
  explored,
  jump,
  close,
}: View & {
  civName(id: number): string;
  explored(tile: number): boolean;
  jump(tile: number): void;
  close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const popup = dialog.current;
    popup?.showModal();
    popup?.querySelector('h2')?.focus();
    return () => popup?.close();
  }, []);
  const data = state.eras.civs[civ];
  if (!data) return null;
  const { rules } = ctx;
  const timeline = eraTimeline(state, ctx, civ);
  const score = eraScoreBreakdown(state, ctx, civ);
  const thresholds = thresholdBreakdown(state, ctx, civ);
  const available = publicAvailableMoments(state, ctx, civ);
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="era-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="era-title" tabIndex={-1}>
        {name(state.eras.world)} Era
      </h2>
      <button type="button" onClick={close}>
        Close era dashboard
      </button>
      <p>{eraStatus({ state, ctx, civ })}</p>
      <p>{forecast(state, rules)}</p>
      <p>
        {ageName(data.age)} · Loyalty pressure {ageLoyaltyPct(state, ctx, civ)}%
      </p>
      <p>Lifetime era score: {lifetimeEraScore(state, civ)}</p>
      {thresholds && (
        <ol aria-label="Age thresholds">
          <li>Dark: below {thresholds.darkBelow.total}</li>
          <li>
            Normal: {thresholds.darkBelow.total}–{thresholds.goldenAt.total - 1}
          </li>
          <li>Golden: {thresholds.goldenAt.total} or more</li>
        </ol>
      )}
      {data.dedications.length > 0 && (
        <details>
          <summary>Active dedications</summary>
          <ul>
            {data.dedications.map((id) => (
              <li key={id}>
                <strong>{name(id)}</strong>: {empireDescription(id)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {score && <BreakdownList title="Era score breakdown" breakdown={score} />}
      {thresholds && (
        <details>
          <summary>Threshold breakdown</summary>
          <BreakdownList title="Dark below" breakdown={thresholds.darkBelow} />
          <BreakdownList title="Golden at" breakdown={thresholds.goldenAt} />
        </details>
      )}
      <Rivals timeline={timeline} civ={civ} civName={civName} />
      <details>
        <summary>Still available</summary>
        <ul>
          {available.map(({ id, score, limit, limitN }) => (
            <li key={id}>
              {name(id)}
              {score !== null && `: +${score}`} ·{' '}
              {limit === 'maxPerTurn'
                ? `${limitN} per turn`
                : limit === 'oncePerEra'
                  ? 'once per era'
                  : limit === 'once'
                    ? 'once'
                    : 'repeatable'}
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Timeline</summary>
        {data.ages.map(({ era, age }) => (
          <section key={era}>
            <h3>
              {name(era)} Era · {ageName(age)}
            </h3>
            <ul>
              {timeline.moments
                .filter((moment) => moment.era === era)
                .map(({ civ: owner, moment, score, turn, tile, subject }, index) => {
                  const label = `Turn ${turn}: ${name(moment)}${subject && rules.records[subject] ? ` — ${name(subject)}` : ''} (+${score})${owner !== civ ? ` · ${civName(owner)}` : ''}`;
                  return (
                    <li key={index}>
                      {tile !== null && explored(tile) ? (
                        <button type="button" onClick={() => jump(tile)}>
                          {label}
                        </button>
                      ) : (
                        label
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </details>
    </dialog>
  );
}
