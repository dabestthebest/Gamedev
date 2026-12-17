import { pctOf } from '#core/fixed.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { CommandOf, CommandType, GameEvent, GameState } from '#rules/_generated/registry.ts';
import { projectProduction } from '#rules/districts/projects.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { CommandHandler, EngineSystem, RulesContext } from '#rules/engine/types.ts';
import type { CityId, CivId, GreatPersonClassId } from '#rules/state/ids.ts';
import { applyCombatWeariness, settleWeariness } from './amenities.ts';
import { borderCulture, claimTiles, growBorders, purchaseTile, swapTile } from './borders.ts';
import { cityTransferred, requiresCaptureResolution, resolveCapture } from './capture.ts';
import { assignCitizens, cityYields, grantPopulation, growCities } from './economy.ts';
import { foundCity, renameCity } from './founding.ts';
import { cityGreatPersonPoints, civGreatPersonBonuses } from './gpp.ts';
import { addLumpProduction, produceItems, purchaseItem, setQueue } from './production.ts';
import type { ProductionScratch } from './production.ts';
import { setSpecialists } from './specialists.ts';
import { settleTreasury } from './treasury.ts';
import type { TreasuryScratch } from './treasury.ts';
import { grantWonderProduction } from './wonderGrants.ts';

interface BorderScratch {
  borderCulture?: Partial<Record<CityId, number>>;
  culture?: Partial<Record<CivId, number>>;
  faith?: Partial<Record<CivId, number>>;
  gpp?: Partial<Record<CivId, Partial<Record<GreatPersonClassId, number>>>>;
}

function applyTileGrant(
  state: GameState,
  { city: id, gained, type }: Extract<GameEvent, { type: 'FeatureRemoved' | 'ResourceHarvested' }>,
  ctx: RulesContext<Ruleset>,
) {
  const city = id === null ? undefined : state.cities[id];
  if (!city) return;
  if (gained.production > 0)
    addLumpProduction(
      state,
      ctx,
      city,
      gained.production,
      type === 'FeatureRemoved' ? 'chop' : 'harvest',
    );
  city.food += gained.food;
  if (gained.gold > 0) addGold(state, ctx, city.owner, gained.gold, 'tile');
}

const focuses = ['balanced', 'food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
const setCityFocus: CommandHandler<CommandOf<'SetCityFocus'>, Ruleset> = {
  validate(state, { city, focus }) {
    if (state.cities[city]!.focus === focus || !focuses.includes(focus))
      return { ok: false, reason: 'ERR_CITY_FOCUS_UNCHANGED', params: {} };
    return { ok: true };
  },
  apply(state, { city, focus }) {
    state.cities[city]!.focus = focus;
  },
  legal(state, civ) {
    return Object.values(state.cities)
      .filter(({ owner }) => owner === civ)
      .flatMap((city) =>
        focuses
          .filter((focus) => focus !== city.focus)
          .map((focus) => ({
            type: 'SetCityFocus',
            civ,
            city: city.id,
            focus,
          })),
      );
  },
};

const system = {
  id: 'cities',
  order: 110,
  commands: {
    FoundCity: foundCity,
    RenameCity: requiresCaptureResolution(renameCity),
    SetQueue: requiresCaptureResolution(setQueue),
    PurchaseItem: requiresCaptureResolution(purchaseItem),
    PurchaseTile: requiresCaptureResolution(purchaseTile),
    SwapTile: requiresCaptureResolution(swapTile),
    SetSpecialists: requiresCaptureResolution(setSpecialists),
    SetCityFocus: requiresCaptureResolution(setCityFocus),
    ResolveCapture: resolveCapture,
  },
  deferredCommands: ['LockTile'],
  reactions: {
    CityTransferred: cityTransferred,
    FeatureRemoved: applyTileGrant,
    ResourceHarvested: applyTileGrant,
    CombatResolved(state, { attacker, defender }, ctx) {
      applyCombatWeariness(state, ctx, attacker, defender);
    },
    PeaceMade(state, { a, b }, ctx) {
      for (const id of [a, b]) {
        const civ = state.civs[id];
        if (civ?.kind === 'major')
          civ.warWeariness = Math.max(
            0,
            civ.warWeariness - (ctx.rules.constants.CITY?.WAR_WEARINESS_PEACE_DROP ?? 250),
          );
      }
    },
    WonderCompleted(state, { city: id }, ctx) {
      const city = state.cities[id];
      if (city)
        claimTiles(state, ctx, city, ctx.rules.constants.CITY?.WONDER_CLAIM_TILES ?? 2, 'wonder');
    },
    EffectGranted(state, { target, effect, source }, ctx) {
      const city = target.kind === 'city' ? state.cities[target.city] : undefined;
      const recipient = target.kind === 'civ' ? target.civ : city?.owner;
      if (source.kind === 'wonder' && target.kind === 'civ' && effect.kind === 'grant') {
        const { kind, amount, pct } = effect.params;
        if (kind === 'treasuryPct' && typeof pct === 'number')
          addGold(state, ctx, target.civ, pctOf(state.civs[target.civ]!.gold, pct), 'wonder');
        if (kind === 'population' && effect.scope === 'allCities' && typeof amount === 'number')
          for (const owned of Object.values(state.cities).sort((a, b) => a.id - b.id))
            if (owned.owner === target.civ)
              for (let i = 0; i < amount; i++) grantPopulation(state, ctx, owned);
      }
      if (
        (target.kind === 'civ' || source.kind === 'greatPerson') &&
        effect.kind === 'gold' &&
        typeof effect.params.amount === 'number' &&
        recipient !== undefined &&
        state.civs[recipient]
      ) {
        addGold(state, ctx, recipient, effect.params.amount, 'grant');
        return;
      }
      if (!city) return;
      if (effect.kind === 'tiles' && typeof effect.params.count === 'number')
        claimTiles(state, ctx, city, effect.params.count, 'reward');
      if (source.kind === 'greatPerson' && effect.kind === 'wonderProduction')
        grantWonderProduction(state, ctx, city, effect);
    },
    BuildingCompleted(state, { city, building }) {
      const record = state.cities[city];
      const key = `building:${building}`;
      if (record && Object.hasOwn(record.progress, key)) {
        record.overflow += record.progress[key]!;
        delete record.progress[key];
      }
    },
  },
  settle(state, ctx) {
    for (const city of Object.values(state.cities)) assignCitizens(state, ctx, city);
  },
  invariants: [],
  roundSteps: {
    yields(
      state: GameState,
      ctx: RulesContext<Ruleset>,
      scratch: ProductionScratch & TreasuryScratch & BorderScratch,
    ) {
      const science: Partial<Record<CivId, number>> = {};
      const culture: Partial<Record<CivId, number>> = {};
      const faith: Partial<Record<CivId, number>> = {};
      const gpp: NonNullable<BorderScratch['gpp']> = {};
      const goldIncome: Partial<Record<CivId, number>> = {};
      const production: NonNullable<ProductionScratch['production']> = {};
      const cultureByCity: NonNullable<BorderScratch['borderCulture']> = {};
      for (const city of Object.values(state.cities)) {
        const yields = cityYields(state, ctx, city);
        science[city.owner] = (science[city.owner] ?? 0) + yields.science.total;
        culture[city.owner] = (culture[city.owner] ?? 0) + yields.culture.total;
        faith[city.owner] = (faith[city.owner] ?? 0) + yields.faith.total;
        const points = (gpp[city.owner] ??= {});
        for (const [id, value] of Object.entries(cityGreatPersonPoints(state, ctx, city))) {
          const cls = id as GreatPersonClassId;
          if (value) points[cls] = (points[cls] ?? 0) + value.total;
        }
        goldIncome[city.owner] = (goldIncome[city.owner] ?? 0) + yields.gold.total;
        const item = city.queue[0];
        production[city.id] =
          item?.kind === 'project'
            ? projectProduction(state, ctx, city, item.id, yields.production.total)
            : yields.production.total;
        cultureByCity[city.id] = borderCulture(state, ctx, city, yields.culture.total);
      }
      for (const { id, alive, kind } of state.civs) {
        if (!alive || kind !== 'major') continue;
        const points = (gpp[id] ??= {});
        const effects = ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: id }) ?? [];
        for (const { cls, amount } of civGreatPersonBonuses(effects))
          points[cls] = (points[cls] ?? 0) + amount;
        for (const { effect, source } of effects) {
          const { amount, yield: yieldKind } = effect.params;
          if (effect.scope !== 'civ' || effect.kind !== 'yield.flat' || typeof amount !== 'number')
            continue;
          if (yieldKind === 'science' && (source.kind === 'civAbility' || source.kind === 'belief'))
            science[id] = (science[id] ?? 0) + amount;
          if (yieldKind === 'culture' && (source.kind === 'civAbility' || source.kind === 'belief'))
            culture[id] = (culture[id] ?? 0) + amount;
          if (source.kind !== 'belief') continue;
          if (yieldKind === 'gold') goldIncome[id] = (goldIncome[id] ?? 0) + amount;
          if (yieldKind === 'faith') faith[id] = (faith[id] ?? 0) + amount;
        }
        ctx.observeFaithIncome?.(state, id, faith[id] ?? 0);
      }
      scratch.science = science;
      scratch.culture = culture;
      scratch.faith = faith;
      scratch.gpp = gpp;
      scratch.goldIncome = goldIncome;
      scratch.production = production;
      scratch.borderCulture = cultureByCity;
    },
    gold: settleTreasury,
    growth: growCities,
    production: produceItems,
    warWeariness: settleWeariness,
    borders(state: GameState, ctx: RulesContext<Ruleset>, scratch: BorderScratch) {
      for (const city of Object.values(state.cities).sort(
        (a, b) => a.owner - b.owner || a.id - b.id,
      ))
        growBorders(state, ctx, city, scratch.borderCulture?.[city.id] ?? 0);
    },
  },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: CommandType[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;
