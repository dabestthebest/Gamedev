import { useRef } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import {
  cultureIncome,
  cultureVictoryProgress,
  policyCost,
  policyDeferredOwners,
  policyStates,
  turnsToNextPolicy,
} from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { cityName } from './cityPanel.tsx';
import { empireDescription, empireName } from './empireContent.ts';

type Adoption = Extract<Command, { type: 'AdoptPolicy' }>;

export function PolicyTrees({
  state,
  ctx,
  civ,
  legal,
  adopt,
}: {
  state: Readonly<GameState>;
  ctx: ReturnType<typeof createContext<Ruleset>>;
  civ: number;
  legal: readonly Command[];
  adopt(command: Adoption, name: string): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { rules } = ctx;
  const pool = state.culture.civs[civ];
  const status = new Map(policyStates(state, ctx, civ).map(({ policy, state }) => [policy, state]));
  const progress = cultureVictoryProgress(state, ctx, civ);
  const { income, cities } = cultureIncome(state, ctx, civ);
  const cost = policyCost(state, ctx, civ, cities);
  const turns = turnsToNextPolicy(state, ctx, civ);
  const commands = new Map(
    legal.flatMap((command) =>
      command.type === 'AdoptPolicy' ? [[command.policy, command] as const] : [],
    ),
  );
  const utopia = progress?.utopia;
  const host = utopia ? state.cities[utopia.city] : undefined;
  const forecast = turns === null ? '—' : turns === 0 ? 'Now' : `${turns} turns`;
  const adopted = pool?.policies.length ?? 0;
  const total = rules.order.pol?.length ?? 0;
  return (
    <>
      <button
        type="button"
        class="policy-chip"
        data-affordable={commands.size > 0}
        onClick={() => dialog.current?.showModal()}
      >
        Social policies
      </button>
      <p>
        Culture: {(pool?.culture ?? 0) / 10} (+{income / 10}/turn) · Next policy: {cost.total / 10}
        {' · '}
        {forecast} · Free policies: {pool?.freePolicies ?? 0} · Adopted: {adopted} / {total}
        {progress && ` · Victory: ${progress.policies} / ${progress.required}`}
      </p>
      <dialog
        ref={dialog}
        class="empire-dialog"
        aria-labelledby="policy-trees-title"
        data-ui-id="policies"
      >
        <div class="empire-heading">
          <h2 id="policy-trees-title">Policy trees</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close policies
          </button>
        </div>
        <div class="empire-toolbar">
          <p>
            Culture: {(pool?.culture ?? 0) / 10} · Per turn: {income / 10}
          </p>
          <p>
            Next policy: {cost.total / 10} culture · {forecast}
          </p>
          <p>
            Free policies: {pool?.freePolicies ?? 0} · Adopted: {adopted} / {total}
            {progress && ` · Victory: ${progress.policies} / ${progress.required}`}
          </p>
        </div>
        <div class="policy-grid">
          {(rules.order.ptree ?? []).map((tree) => {
            const row = rules.records[tree]!;
            const roster = row.policies as Adoption['policy'][];
            const era = (rules.order.era ?? []).find(
              (id) => rules.records[id]?.eraIndex === row.era,
            );
            const completed = pool?.treesCompleted.includes(tree as `ptree.${string}`);
            const count = roster.filter((id) => status.get(id) === 'adopted').length;
            return (
              <section class="policy-tree" key={tree} aria-label={empireName(tree)}>
                <h3 title={empireDescription(tree)}>{empireName(tree)}</h3>
                <ul>
                  {roster.map((policy) => {
                    const name = empireName(policy);
                    const entry = rules.records[policy]!;
                    const command = commands.get(policy);
                    const owners = policyDeferredOwners(state, rules, civ, policy);
                    const reason = status.get(policy);
                    const needed = ((entry.requires ?? []) as Adoption['policy'][]).filter(
                      (id) => status.get(id) !== 'adopted',
                    );
                    const caption =
                      reason === 'adopted'
                        ? '✓ Adopted'
                        : reason === 'adoptable'
                          ? '◆ Adoptable now'
                          : reason === 'ERR_POL_TREE_LOCKED'
                            ? `Unlocks in the ${era ? empireName(era) : 'required'} era`
                            : reason === 'ERR_POL_REQUIRES'
                              ? `Requires ${needed.map(empireName).join(', ')}`
                              : reason === 'ERR_POL_CULTURE'
                                ? 'Affordable later'
                                : 'Unavailable';
                    return (
                      <li key={policy} data-slot={String(entry.slot)} data-state={reason}>
                        <button
                          type="button"
                          disabled={!command}
                          title={empireDescription(policy)}
                          onClick={() => command && adopt(command, name)}
                        >
                          {name}
                        </button>
                        <small>{caption}</small>
                        {owners.length > 0 && reason !== 'adopted' && (
                          <small>{owners.join(', ')}</small>
                        )}
                      </li>
                    );
                  })}
                  <li data-slot="finisher" data-state={completed ? 'adopted' : 'locked'}>
                    <strong>Finisher</strong>
                    <small>
                      {completed ? '✓ Completed' : `${count} / ${roster.length} adopted`}
                    </small>
                  </li>
                </ul>
              </section>
            );
          })}
        </div>
        {progress && (
          <div class="policy-progress" aria-label="Culture victory progress">
            <strong>Culture victory</strong>
            <span>
              Policies {progress.policies} / {progress.required}
            </span>
            <span>Industrial era {progress.eraMet ? 'reached' : 'not reached'}</span>
            <span>
              Utopia:{' '}
              {utopia && host
                ? `${cityName(host)} · ${utopia.progress / 10} / ${utopia.cost / 10} · Turns left: ${utopia.turnsLeft ?? '—'}`
                : 'Not started'}
            </span>
          </div>
        )}
      </dialog>
    </>
  );
}
