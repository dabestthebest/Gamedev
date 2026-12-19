import type { GameState } from '#rules/api.ts';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { isExplored, score, victoryProgress } from '#rules/api.ts';
import { cityNameText } from '#client/state/strings.ts';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';
import { victoryRows } from './victoryRows.ts';

type Context = Parameters<typeof victoryProgress>[1];
type Progress = ReturnType<typeof victoryProgress>;
type Kind = NonNullable<GameState['victory']['type']>;
export const victoryKinds = ['domination', 'science', 'culture'] as const;
export const victoryName = (kind: Kind) => kind[0]!.toUpperCase() + kind.slice(1);
export function civName(state: Readonly<GameState>, id: number) {
  const civ = state.civs[id];
  return civ?.civType
    ? empireName(civ.civType)
    : civ?.kind === 'freeCities'
      ? 'Free Cities'
      : civ?.kind === 'barbarian'
        ? 'Barbarians'
        : `Seat ${id}`;
}

function cityLabel(state: Readonly<GameState>, id: number | null) {
  const city = id === null ? undefined : state.cities[id];
  return (city?.customName || cityNameText(city?.nameKey)) ?? '?';
}

function capitalLabel(state: Readonly<GameState>, city: number | null, holder: number | null) {
  const tile = city === null ? undefined : state.cities[city]?.tile;
  if (tile === undefined || !isExplored(state, 0, tile)) return '?';
  return `${cityLabel(state, city)}: ${holder === null ? 'Unmet civilization' : civName(state, holder)}`;
}

function projectText(
  state: Readonly<GameState>,
  project: { city: number | null; progress: number; cost: number; turnsLeft: number | null },
) {
  const { city, progress, cost, turnsLeft } = project;
  return `${cityLabel(state, city)} ${progress / 10} / ${cost / 10}${
    turnsLeft === null ? '' : `, ${turnsLeft} ${turnsLeft === 1 ? 'turn' : 'turns'}`
  }`;
}

export function VictoryProgressScreen({
  state,
  ctx,
  progress,
  close,
}: {
  state: Readonly<GameState>;
  ctx: Context;
  progress: Progress;
  close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const modal = dialog.current;
    return () => modal?.close();
  }, []);
  const { continued, type, winner, turn } = state.victory;
  const techCount = ctx.rules.order.tech?.filter((id) => id !== 'tech.future_tech').length ?? 0;
  return (
    <dialog
      ref={dialog}
      class="victory-progress"
      aria-label="Victory progress"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <section class="victory-screen">
        <div class="victory-heading">
          <h2>Victory progress</h2>
          <button type="button" onClick={close}>
            Close victory progress
          </button>
        </div>
        {continued && type && winner !== null && (
          <p class="victory-decision">
            Decided: {civName(state, winner)}, {victoryName(type)} victory, turn {turn}
          </p>
        )}
        <div class="victory-table">
          <table>
            <thead>
              <tr>
                <th>Civilization</th>
                <th>Score</th>
                {victoryKinds.map((kind) => (
                  <th key={kind}>{victoryName(kind)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {victoryRows(progress).map((row) => (
                <tr key={row.civ} class={row.alive ? undefined : 'victory-muted'}>
                  {!row.alive ? (
                    <th colSpan={5}>
                      {civName(state, row.civ)} · Eliminated on turn {row.eliminatedTurn}
                    </th>
                  ) : (
                    <>
                      <th scope="row">
                        {row.met ? civName(state, row.civ) : 'Unmet civilization'}
                      </th>
                      <td>
                        {row.score === null ? (
                          '?'
                        ) : (
                          <Num
                            value={{ ...score(state, ctx, row.civ), unit: 'integer' }}
                            label="Score"
                          />
                        )}
                      </td>
                      {victoryKinds.map((kind) => (
                        <td
                          key={kind}
                          class={row[kind]?.enabled === false ? 'victory-muted' : undefined}
                        >
                          {row.warnings.some((key) => key.startsWith(`${kind}:`)) && (
                            <strong>Warning</strong>
                          )}
                          {row[kind]?.enabled === false ? (
                            'Switched off in setup'
                          ) : kind === 'domination' && row.domination ? (
                            <>
                              <div>
                                Original capitals held {row.domination.held} /{' '}
                                {row.domination.required}
                              </div>
                              {row.domination.capitals.map(({ city, originalOwner, holder }) => (
                                <div key={originalOwner}>{capitalLabel(state, city, holder)}</div>
                              ))}
                            </>
                          ) : kind === 'science' && row.science ? (
                            <>
                              <div>
                                Techs {row.science.techs} / {techCount}
                              </div>
                              {row.science.components.map((component) => (
                                <div key={component.project}>
                                  {empireName(component.project)}:{' '}
                                  {component.status === 'done'
                                    ? `Done (${cityLabel(state, component.city)})`
                                    : component.status === 'none'
                                      ? 'Not started'
                                      : projectText(state, component)}
                                </div>
                              ))}
                            </>
                          ) : kind === 'culture' && row.culture ? (
                            <>
                              <div>
                                Policies {row.culture.policies} / {row.culture.required}
                              </div>
                              <div>Industrial era: {row.culture.eraMet ? 'yes' : 'no'}</div>
                              <div>
                                Utopia:{' '}
                                {type === 'culture' && winner === row.civ
                                  ? 'Done'
                                  : row.culture.utopia
                                    ? projectText(state, row.culture.utopia)
                                    : 'Not started'}
                              </div>
                            </>
                          ) : null}
                        </td>
                      ))}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {progress.unmetCount > 0 && (
          <p>
            {progress.unmetCount} {progress.unmetCount === 1 ? 'civilization' : 'civilizations'} not
            yet met
          </p>
        )}
      </section>
    </dialog>
  );
}
