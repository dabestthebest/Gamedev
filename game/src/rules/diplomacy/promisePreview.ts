import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import type { TileIndex } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState } from '#rules/_generated/registry.ts';
import type { CivId, PromiseKindId } from '#rules/state/ids.ts';
import { viewOf } from './selectors.ts';

export function nearCity(state: Readonly<GameState>, tile: TileIndex, owner: CivId, range: number) {
  const axial = (at: TileIndex) => toAxial(tileOffset(at, state.map.width));
  const site = axial(tile);
  return Object.values(state.cities).some(
    (city) => city.owner === owner && hexDistance(site, axial(city.tile)) <= range,
  );
}

export function promiseBreaks(state: Readonly<GameState>, rules: Ruleset, command: Command) {
  function breaks(asker: CivId): PromiseKindId | null {
    switch (command.type) {
      case 'FoundCity': {
        const tile = state.units[command.unit]?.tile;
        return tile !== undefined &&
          nearCity(state, tile, asker, rules.constants.DIP!.SETTLE_NEAR_RANGE!)
          ? 'promise.no_settling'
          : null;
      }
      case 'SpreadReligion':
        return state.cities[command.city]?.owner === asker ? 'promise.stop_converting' : null;
      case 'DeclareWar':
        return command.target === asker ? 'promise.no_war' : null;
      case 'Propose':
        return command.terms.kind === 'jointWar' && command.terms.target === asker
          ? 'promise.no_war'
          : null;
      case 'RespondProposal': {
        const proposal = state.diplomacy.proposals[command.proposal];
        return command.accept &&
          proposal?.to === command.civ &&
          proposal.terms.kind === 'jointWar' &&
          proposal.terms.target === asker
          ? 'promise.no_war'
          : null;
      }
      default:
        return null;
    }
  }

  return state.civs
    .flatMap(({ id: asker, kind }) => {
      if (asker === command.civ || kind !== 'major') return [];
      const promise = breaks(asker);
      return promise &&
        viewOf(state, asker, command.civ)?.promises.some(
          (record) => record.kind === promise && record.state === 'active',
        )
        ? [{ asker, promise }]
        : [];
    })
    .sort((a, b) => a.asker - b.asker);
}
