import type { Ruleset } from '#data/ruleset.ts';
import type { Validation } from '#rules/engine/types.ts';
import type { GameSetup } from '#rules/state/types.ts';
import type { MapSizeId, MapTypeId } from '#rules/state/ids.ts';

interface MapSize {
  width: number;
  height: number;
  civsMin: number;
  civsMax: number;
  cityStatesDefault: Record<number, number>;
  cityStatesMax: number;
  startMinDistance: number;
}
interface Layout {
  civsA: number;
  civsB: number;
  split: number;
  shareA: number;
}
interface MapType {
  landShare: number;
  layouts: Record<string, Layout>;
}
export function mapSize(rules: Ruleset, id: MapSizeId): MapSize | undefined {
  return rules.records[id] as MapSize | undefined;
}
export function mapType(rules: Ruleset, id: MapTypeId): MapType | undefined {
  return rules.records[id] as MapType | undefined;
}
export function layoutKey(majors: number, twoPlusTwo: boolean) {
  return majors === 4 && twoPlusTwo ? '2+2' : majors + '+0';
}
export function validateMapSetup(setup: GameSetup, rules: Ruleset): Validation {
  const fail = (field: string): Validation => ({
    ok: false,
    reason: 'ERR_MAPGEN_SETUP',
    params: { field },
  });
  const size = mapSize(rules, setup.mapSize);
  if (
    !Object.hasOwn(rules.order, 'mapsize') ||
    !rules.order.mapsize!.includes(setup.mapSize) ||
    !size
  )
    return fail('mapSize');
  if (setup.players.length < size.civsMin || setup.players.length > size.civsMax)
    return fail('players');
  if (
    !Number.isInteger(setup.cityStateCount) ||
    setup.cityStateCount < 0 ||
    setup.cityStateCount > size.cityStatesMax
  )
    return fail('cityStateCount');
  if (setup.mapType !== 'maptype.continents' && setup.mapType !== 'maptype.pangaea')
    return fail('mapType');
  return { ok: true };
}
