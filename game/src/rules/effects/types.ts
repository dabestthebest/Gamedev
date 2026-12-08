import type { TileIndex } from '#core/types.ts';
import type { CityId, CivId, UnitId } from '#rules/state/ids.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';

export type EffectParam =
  string | number | boolean | null | EffectParam[] | { [key: string]: EffectParam };

export type EffectScope =
  | 'civ'
  | 'allCities'
  | 'thisCity'
  | 'capital'
  | 'citiesInRange'
  | 'units'
  | 'unitsInRange'
  | 'thisTile'
  | 'adjacentTiles';

export interface Effect {
  kind: string;
  scope: EffectScope;
  params: Record<string, EffectParam>;
  when: Condition[];
}

export interface Condition {
  kind: string;
  params: Record<string, EffectParam>;
}

export type EffectSourceKind =
  | 'system'
  | 'difficulty'
  | 'civAbility'
  | 'leaderAbility'
  | 'uniqueUnit'
  | 'uniqueBuilding'
  | 'tech'
  | 'policy'
  | 'policyTree'
  | 'pantheon'
  | 'belief'
  | 'building'
  | 'district'
  | 'wonder'
  | 'naturalWonder'
  | 'greatPerson'
  | 'greatWork'
  | 'dedication'
  | 'age'
  | 'cityState'
  | 'alliance'
  | 'tradeRoute'
  | 'promotion'
  | 'loyalty'
  | 'amenities';

export interface EffectSource {
  kind: EffectSourceKind;
  id: string;
  civ: CivId | null;
  city: CityId | null;
}

export type EffectTarget =
  | { kind: 'civ'; civ: CivId }
  | { kind: 'city'; city: CityId }
  | { kind: 'unit'; unit: UnitId }
  | { kind: 'tile'; tile: TileIndex; civ: CivId };

export interface ActiveEffect {
  effect: Effect;
  source: EffectSource;
}

export type EffectProvider<R = unknown> = (
  state: Readonly<GameState>,
  ctx: RulesContext<R>,
  target: EffectTarget,
) => readonly ActiveEffect[];
