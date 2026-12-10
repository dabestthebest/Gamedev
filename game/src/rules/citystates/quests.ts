import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import { pick, weighted } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { baseDistrictType } from '#rules/districts/selectors.ts';
import { isLand, neighbours } from '#rules/map/selectors.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { classes, offer, prophet } from '#rules/greatpeople/offers.ts';
import { atWar } from '#rules/movement/zoc.ts';
import { foundedReligion } from '#rules/religion/founding.ts';
import type { CivId, QuestKindId, TechId } from '#rules/state/ids.ts';
import { hasEureka } from '#rules/tech/eurekas.ts';
import { knowsTech, techRow } from '#rules/tech/selectors.ts';
import { revealTiles } from '#rules/visibility/memory.ts';

export function issueQuest(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  cityState: CivId,
  civ: CivId,
) {
  const record = state.cityStates.states[cityState];
  if (!record || record.city === null || record.quests[civ]) return;
  const city = state.cities[record.city];
  if (!city) return;
  const { rules } = ctx;
  const kind = rules.cityStateKinds?.[String(rules.cityStates?.[record.type]?.type)];
  const constants = rules.constants.CS!;
  const candidates = new Map<QuestKindId, { targets: (string | null)[]; draw: boolean }>();
  const add = (id: QuestKindId, targets: (string | null)[], draw = false) => {
    if (targets.length) candidates.set(id, { targets, draw });
  };
  if (!atWar(state, cityState, civ)) {
    if (
      knowsTech(state, civ, 'tech.the_wheel') &&
      !Object.values(state.trade.routes).some(
        (route) => route.owner === civ && route.destination === city.id,
      )
    )
      add('quest.trade_route', [null]);

    const { width } = state.map;
    const center = toAxial(tileOffset(city.tile, width));
    const camp = state.map.tiles
      .flatMap(({ improvement }, tile) =>
        state.world.camps[tile] || improvement === 'imp.barbarian_camp' ? [tile] : [],
      )
      .map((tile) => ({
        tile,
        distance: hexDistance(center, toAxial(tileOffset(tile, width))),
      }))
      .filter(({ distance }) => distance <= constants.CS_QUEST_CAMP_RADIUS!)
      .sort((a, b) => a.distance - b.distance || a.tile - b.tile)[0];
    if (camp) add('quest.clear_camp', [String(camp.tile)]);

    const research = state.tech.civs[civ];
    if (research) {
      const targets = (rules.order.tech ?? []).flatMap((id) => {
        const tech = techRow(rules, id as TechId);
        return tech &&
          hasEureka(tech.id) &&
          !research.known.includes(tech.id) &&
          !(tech.id in research.boosted) &&
          tech.prerequisites.every((p) => research.known.includes(p))
          ? [tech]
          : [];
      });
      add(
        'quest.eureka',
        targets.sort((a, b) => a.col - b.col || a.row - b.row).map(({ id }) => id),
        true,
      );
    }

    const ownCities = Object.values(state.cities).filter(({ owner }) => owner === civ);
    const complete = Object.values(state.districts.byTile)
      .filter(({ city, complete }) => complete && state.cities[city]?.owner === civ)
      .map(({ type }) => baseDistrictType(rules, type));
    const districts = (rules.order.dist ?? []).filter((id) => {
      const row = rules.records[id]!;
      if (
        !row.specialty ||
        row.replaces != null ||
        (typeof row.tech === 'string' && !knowsTech(state, civ, row.tech as TechId)) ||
        complete.filter((type) => type === id).length >= ownCities.length
      )
        return false;
      if (id !== 'dist.harbor') return true;
      const placement = row.placement as { waterTerrains: string[] };
      return state.map.tiles.some(
        ({ owner, city: claiming, terrain }, tile) =>
          owner === civ &&
          claiming !== null &&
          placement.waterTerrains.includes(terrain) &&
          neighbours(state, tile).some((at) => isLand(state, at)),
      );
    });
    const preferredDistrict = String(kind?.district);
    if (districts.includes(preferredDistrict)) add('quest.district', [preferredDistrict]);
    else add('quest.district', districts, true);

    const people = classes(rules).filter(
      (cls) =>
        cls !== prophet &&
        complete.some((type) => type === rules.records[cls]?.district) &&
        offer(state, rules, cls).length > 0,
    );
    const preferredClass = kind?.gpClass;
    if (preferredClass && people.some((cls) => cls === preferredClass))
      add('quest.great_person', [String(preferredClass)]);
    else add('quest.great_person', people, true);

    const religion = foundedReligion(state, civ)?.id;
    if (religion && state.religion.cities[city.id]?.majority !== religion)
      add('quest.convert', [religion]);
  }

  const eligible = (Object.keys(rules.quests ?? {}) as QuestKindId[]).filter((id) =>
    candidates.has(id),
  );
  if (!eligible.length) {
    record.questEmptied[civ] = state.meta.turn;
    return;
  }
  const rng = state.meta.rng.cityStates;
  const id =
    eligible[
      weighted(
        rng,
        eligible.map((id) =>
          id === kind?.preferredQuest
            ? constants.CS_QUEST_WEIGHT_PREFERRED!
            : constants.CS_QUEST_WEIGHT_OTHER!,
        ),
      )
    ]!;
  const { targets, draw } = candidates.get(id)!;
  const target = draw ? pick(rng, targets) : targets[0]!;
  const quest = { kind: id, target, issued: state.meta.turn };
  record.quests[civ] = quest;
  ctx.emit(
    { type: 'QuestIssued', cityState, civ, quest },
    { tiles: [], civs: [civ], global: false },
  );
  if (id === 'quest.clear_camp') revealTiles(state, ctx, civ, [Number(target)]);
}
