interface DifficultyEffect {
  kind: string;
  scope: 'allCities' | 'civ';
  params: Record<string, string | number>;
  when: { kind: string; params: Record<string, string> }[];
}

export interface DifficultyDef {
  id: `diff.${string}`;
  aiYieldPct: number;
  aiGrowthPct: number;
  warGraceTurn: number;
  humanBarbarianCs: number;
  aiExtraStartUnits: readonly `unit.${string}`[];
  aiStartPromotions: number;
  barbarianBorderTurn: number;
  aiTopChoices: number;
  aiWarMotivation: number;
  victoryDenialMax: number;
  aiEnvoyKeep: number;
  ratioHumanDivisorPct: number;
  closeToVictoryPct: number;
  hofPct: number;
  effects: readonly DifficultyEffect[];
}

export function difficultyEffects({
  aiYieldPct,
  aiGrowthPct,
  humanBarbarianCs,
}: Omit<DifficultyDef, 'effects'>) {
  const effects: DifficultyEffect[] = [];
  const ai = [{ kind: 'owner.controller', params: { is: 'ai' } }];
  if (aiYieldPct) {
    const classes = [
      'unitLand',
      'unitNaval',
      'unitCivilian',
      'unitReligious',
      'building',
      'district',
      'project',
      'repair',
    ];
    if (aiYieldPct < 0) classes.push('wonder');
    for (const itemClass of classes)
      effects.push({
        kind: 'production.pct',
        scope: 'allCities',
        params: { class: itemClass, pct: aiYieldPct },
        when: ai,
      });
    for (const yieldKind of ['science', 'culture', 'faith', 'gold'])
      effects.push({
        kind: 'yield.pct',
        scope: 'allCities',
        params: { yield: yieldKind, pct: aiYieldPct },
        when: ai,
      });
  }
  if (aiGrowthPct)
    effects.push({
      kind: 'growth.pct',
      scope: 'allCities',
      params: { pct: aiGrowthPct },
      when: ai,
    });
  if (aiYieldPct)
    effects.push({ kind: 'influence.pct', scope: 'civ', params: { pct: aiYieldPct }, when: ai });
  if (humanBarbarianCs)
    effects.push({
      kind: 'combat.strength',
      scope: 'civ',
      params: { amount: humanBarbarianCs },
      when: [
        { kind: 'owner.controller', params: { is: 'human' } },
        { kind: 'combat.opponentOwner', params: { is: 'barbarian' } },
      ],
    });
  return effects;
}
