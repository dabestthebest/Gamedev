import { compareString } from '#core/sort.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type {
  ActiveEffect,
  Condition,
  EffectProvider,
  EffectSourceKind,
  EffectTarget,
} from './types.ts';

const sourceOrder: readonly EffectSourceKind[] = [
  'system',
  'difficulty',
  'civAbility',
  'leaderAbility',
  'uniqueUnit',
  'uniqueBuilding',
  'tech',
  'policy',
  'policyTree',
  'pantheon',
  'belief',
  'building',
  'district',
  'wonder',
  'naturalWonder',
  'greatPerson',
  'greatWork',
  'dedication',
  'age',
  'cityState',
  'alliance',
  'tradeRoute',
  'promotion',
  'loyalty',
  'amenities',
];

export function collectEffects<R>(
  state: Readonly<GameState>,
  ctx: RulesContext<R>,
  target: EffectTarget,
  inputs: {
    content: EffectProvider<R>;
    providers: readonly EffectProvider<R>[];
    testCondition: (condition: Condition, entry: ActiveEffect, target: EffectTarget) => boolean;
  },
): ActiveEffect[] {
  return [
    ...inputs.content(state, ctx, target),
    ...inputs.providers.flatMap((provide) => provide(state, ctx, target)),
  ]
    .filter((entry) =>
      entry.effect.when.every((condition) => inputs.testCondition(condition, entry, target)),
    )
    .sort(
      (a, b) =>
        sourceOrder.indexOf(a.source.kind) - sourceOrder.indexOf(b.source.kind) ||
        compareString(a.source.id, b.source.id) ||
        (a.source.civ ?? -1) - (b.source.civ ?? -1) ||
        (a.source.city ?? -1) - (b.source.city ?? -1),
    );
}
