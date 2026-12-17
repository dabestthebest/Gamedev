import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { cultureVictoryProgress } from '#rules/culture/selectors.ts';
import { pairKey } from '#rules/diplomacy/contact.ts';
import { projectProduction, victoryProject } from '#rules/districts/projects.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { hasCompletedTree } from '#rules/tech/selectors.ts';
import { isExplored } from '#rules/visibility/selectors.ts';
import { components } from './projects.ts';
import { score, tallies } from './score.ts';

const capitalsOf = (state: Readonly<GameState>) =>
  state.civs
    .filter(({ kind, id }) => kind === 'major' && state.map.starts[id] !== undefined)
    .flatMap(({ id, originalCapital }) =>
      originalCapital === null ? [] : [{ id, city: originalCapital }],
    );
export const requiredCapitals = (state: Readonly<GameState>) =>
  capitalsOf(state).map(({ city }) => city);
export const missingCapitals = (state: Readonly<GameState>, civ: CivId) =>
  requiredCapitals(state).filter((city) => state.cities[city]?.owner !== civ);

export function spaceStatus(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  return components(ctx.rules).map((project) => {
    const held = state.victory.spaceComponents[civ]?.[project];
    const entry = `project:${project}` as const;
    const city =
      held !== undefined
        ? state.cities[held]
        : cities.find(
            ({ queue, progress }) =>
              (progress[entry] ?? 0) > 0 ||
              queue.some((item) => item.kind === 'project' && item.id === project),
          );
    const cost = victoryProject(ctx.rules, project)!.baseCost;
    const progress = held !== undefined ? cost : (city?.progress[entry] ?? 0);
    const item = city?.queue[0];
    const rate =
      held === undefined && city && item?.kind === 'project' && item.id === project
        ? projectProduction(
            state,
            ctx,
            city,
            project,
            cityYields(state, ctx, city).production.total,
          )
        : 0;
    return {
      project,
      status:
        held !== undefined ? ('done' as const) : city ? ('inProgress' as const) : ('none' as const),
      city: city?.id ?? null,
      progress,
      cost,
      turnsLeft: rate > 0 ? Math.ceil((cost - progress) / rate) : null,
    };
  });
}

export function testWarnings(state: GameState, ctx: RulesContext<Ruleset>) {
  if (
    state.meta.phase === 'ended' ||
    state.victory.winner !== null ||
    state.meta.setup.flags.noVictory
  )
    return;
  const vic = ctx.rules.constants.VIC;
  const prior = new Set(state.victory.warnings);
  const next: string[] = [];
  const required = capitalsOf(state);
  for (const { id, kind, alive } of state.civs) {
    if (kind !== 'major' || !alive) continue;
    function stage(kind: Warning['kind'], stage: Warning['stage'], detail: Warning['detail']) {
      if (!state.meta.setup.victories[kind]) return;
      const key = `${id}:${kind}:${stage}`;
      next.push(key);
      if (!prior.has(key))
        ctx.emit(
          { type: 'VictoryWarning', civ: id, kind, stage, detail },
          { tiles: [], civs: [], global: true },
        );
    }
    const held = required.filter(({ city }) => state.cities[city]?.owner === id);
    if (
      required.length - held.length === vic?.DOMINATION_WARNING_MISSING &&
      held.some((c) => c.id !== id)
    )
      stage('domination', 'capitals', { held: held.length, required: required.length });
    const { techs, policies } = tallies(state, id);
    if (hasCompletedTree(state, ctx.rules, id)) stage('science', 'tree', { techs });
    const space = spaceStatus(state, ctx, id);
    const count = space.filter(({ status }) => status === 'done').length;
    const inProgress = space.filter(({ status }) => status === 'inProgress');
    const withTurns = inProgress.flatMap(({ turnsLeft }) =>
      turnsLeft === null ? [] : [turnsLeft],
    );
    if (inProgress.some(({ progress }) => progress > 0))
      stage('science', 'started', {
        components: count,
        ...(withTurns.length ? { turnsLeft: Math.min(...withTurns) } : {}),
      });
    if (count >= (vic?.SCIENCE_WARNING_COMPONENTS ?? Infinity))
      stage('science', 'components', { components: count });
    if (policies >= (vic?.CULTURE_WARNING_POLICIES ?? Infinity))
      stage('culture', 'policies', { policies });
    const utopia = cultureVictoryProgress(state, ctx, id)?.utopia;
    if (utopia && utopia.progress > 0) {
      const { progress, cost, turnsLeft } = utopia;
      stage('culture', 'utopia', { progress, cost, ...(turnsLeft === null ? {} : { turnsLeft }) });
    }
  }
  state.victory.warnings = next.sort();
}

type Warning = Extract<GameEvent, { type: 'VictoryWarning' }>;

export function victoryProgress(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: CivId,
) {
  const met = (id: CivId) =>
    id === viewer || state.diplomacy.pairs[pairKey(viewer, id)]?.met != null;
  let unmetCount = 0;
  const rows = state.civs
    .filter(({ kind }) => kind === 'major')
    .flatMap(({ id, alive, eliminatedTurn }) => {
      const known = met(id);
      const warnings = state.victory.warnings
        .filter((key) => key.startsWith(`${id}:`))
        .map((key) => key.slice(String(id).length + 1));
      if (!known && (!alive || !warnings.length)) {
        if (alive) unmetCount++;
        return [];
      }
      const allowed = (kind: Warning['kind']) =>
        alive && (known || warnings.some((key) => key.startsWith(`${kind}:`)));
      const showCity = (city: number | null) =>
        city !== null &&
        state.cities[city] &&
        (viewer === id || isExplored(state, viewer, state.cities[city].tile))
          ? city
          : null;
      const { victories } = state.meta.setup;
      const required = capitalsOf(state);
      const culture = allowed('culture') ? cultureVictoryProgress(state, ctx, id) : null;
      return [
        {
          civ: id,
          met: known,
          alive,
          eliminatedTurn,
          warnings,
          score: alive && known ? score(state, ctx, id).total : null,
          domination: allowed('domination')
            ? {
                enabled: victories.domination,
                required: required.length,
                held: required.filter(({ city }) => state.cities[city]?.owner === id).length,
                capitals: required.map(({ id: originalOwner, city }) => {
                  const visible = showCity(city);
                  const owner = state.cities[city]?.owner;
                  return {
                    city: visible,
                    originalOwner,
                    holder:
                      visible !== null &&
                      owner !== undefined &&
                      (!['major', 'cityState'].includes(state.civs[owner]?.kind ?? '') ||
                        met(owner))
                        ? owner
                        : null,
                  };
                }),
              }
            : null,
          science: allowed('science')
            ? {
                enabled: victories.science,
                techs: tallies(state, id).techs,
                components: spaceStatus(state, ctx, id).map((component) => ({
                  ...component,
                  city: showCity(component.city),
                })),
              }
            : null,
          culture: culture
            ? {
                ...culture,
                enabled: victories.culture,
                utopia: culture.utopia && {
                  ...culture.utopia,
                  city: showCity(culture.utopia.city),
                },
              }
            : null,
        },
      ];
    });
  return { rows, unmetCount };
}
