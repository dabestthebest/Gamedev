import { decodeBitset, encodeBitset } from '#core/bitset.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { goldBalance } from '#rules/cities/treasury.ts';
import { cultureIncome } from '#rules/culture/selectors.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { militaryPower } from '#rules/units/selectors.ts';
import { score, tallies } from './score.ts';
import type { HistoryMarker, TurnRecord } from './slice.ts';

export function mark(
  state: GameState,
  kind: HistoryMarker['kind'],
  civ: number | null = null,
  other: number | null = null,
  tile: number | null = null,
  subject: string | number | null = null,
  turn = state.meta.turn,
) {
  state.history.markers.push({
    turn,
    kind,
    civ,
    other,
    tile,
    subject: subject === null ? null : String(subject),
  });
}

export function recordHistory(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  turn = state.meta.turn,
) {
  const { history } = state;
  const owners = Uint8Array.from(state.map.tiles, ({ owner }) => (owner === null ? 0 : owner + 1));
  const previous = history.owners ? decodeBitset(history.owners, owners.length * 8) : undefined;
  const last = history.turns.at(-1);
  const same = last?.turn === turn;
  const changes = new Map(same ? last.ownerDelta : []);
  owners.forEach((owner, tile) => {
    if (owner !== (previous?.[tile] ?? 0)) changes.set(tile, owner);
  });
  const ownerDelta: TurnRecord['ownerDelta'] = [...changes].sort(([a], [b]) => a - b);
  const stats = state.civs.map(({ kind, alive, id }) => {
    if (kind !== 'major' || !alive) return [];
    const counts = tallies(state, id);
    const yields = counts.cities.map((city) => cityYields(state, ctx, city));
    const science = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: id }) ?? []).reduce(
      (sum, { effect, source }) =>
        sum +
        (source.kind === 'belief' &&
        effect.kind === 'yield.flat' &&
        effect.params.yield === 'science'
          ? Number(effect.params.amount)
          : 0),
      yields.reduce((sum, entry) => sum + entry.science.total, 0),
    );
    return [
      score(state, ctx, id).total,
      science,
      cultureIncome(state, ctx, id).income,
      goldBalance(state, ctx, id).parts[0]?.value ?? 0,
      yields.reduce((sum, entry) => sum + entry.production.total, 0),
      militaryPower(state, ctx.rules, id),
      counts.cities.length,
      counts.population,
      counts.techs,
      counts.policies,
    ];
  });
  if (same) Object.assign(last, { ownerDelta, stats });
  else history.turns.push({ turn, ownerDelta, stats });
  history.owners = encodeBitset(owners);
}

export function replayOwnersAt(state: Readonly<GameState>, turn: number) {
  const owners = new Uint8Array(state.map.tiles.length);
  for (const record of state.history.turns) {
    if (record.turn > turn) break;
    for (const [tile, owner] of record.ownerDelta) owners[tile] = owner;
  }
  return owners;
}

export function replayCitiesAt(state: Readonly<GameState>, turn: number) {
  const cities = new Map<number, HistoryMarker>();
  for (const marker of state.history.markers) {
    if (marker.turn > turn || marker.tile === null) continue;
    if (marker.kind === 'cityFounded') cities.set(marker.tile, marker);
    if (marker.kind === 'cityRazed') cities.delete(marker.tile);
  }
  return cities;
}
