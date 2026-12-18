import { expect, test } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashState } from '#core/hash.ts';
import { buildRuleset, RulesetError } from '#data/ruleset.ts';
import { buildFixtureRuleset } from '#tests/support/ruleset.ts';
import { checkDocumentation } from '#tools/check-content.ts';
import type { AnySchemaObject } from 'ajv';

function readFiles(root: URL): Record<string, string> {
  return Object.fromEntries(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const path = join(entry.parentPath, entry.name);
        return [
          relative(fileURLToPath(root), path).replaceAll('\\', '/'),
          readFileSync(path, 'utf8'),
        ];
      }),
  );
}

const source = new URL('../../data/rules/', import.meta.url);
const rawText = readFiles(source);
const raw = Object.fromEntries(
  Object.entries(rawText).map(([name, text]) => [name, JSON.parse(text) as unknown]),
);
const schemas = Object.fromEntries(
  Object.entries(readFiles(new URL('../../data/schema/', import.meta.url)))
    .filter(([name]) => !['common.schema.json', 'manifest.schema.json'].includes(name))
    .map(([name, text]) => [name, JSON.parse(text) as AnySchemaObject]),
);

test('WP-007-AC1 WP-007-AC2 WP-007-AC3 WP-007-AC5 ARCH-780: vertical slice values, order and English keys', () => {
  const rules = buildRuleset(raw, schemas);
  expect(rules.order.ter).toEqual([
    'ter.grassland',
    'ter.plains',
    'ter.desert',
    'ter.tundra',
    'ter.snow',
    'ter.hills',
    'ter.mountain',
    'ter.coast',
    'ter.ocean',
    'ter.lake',
  ]);
  expect(rules.records['ter.grassland']).toMatchObject({ moveCost: 4, yields: { food: 20 } });
  expect(rules.records['ter.mountain']).toMatchObject({ moveCost: null, workable: false });
  expect(rules.records['mapsize.medium']).toMatchObject({
    width: 54,
    height: 32,
    cityStatesMax: 7,
  });
  expect(rules.records['maptype.continents']?.landShare).toBe(400);
  expect(rules.records['unit.builder']).toMatchObject({ moves: 8, charges: 3, cost: 400 });
  expect(rules.order.unit).toEqual([
    'unit.eagle_warrior',
    'unit.legion',
    'unit.settler',
    'unit.builder',
    'unit.warrior',
    'unit.trader',
    'unit.scout',
    'unit.archer',
    'unit.spearman',
    'unit.heavy_chariot',
    'unit.galley',
    'unit.horseman',
    'unit.swordsman',
    'unit.catapult',
    'unit.quadrireme',
    'unit.crossbowman',
    'unit.trebuchet',
    'unit.pikeman',
    'unit.man_at_arms',
    'unit.knight',
    'unit.courser',
    'unit.musketman',
    'unit.pike_and_shot',
    'unit.bombard',
    'unit.caravel',
    'unit.frigate',
    'unit.line_infantry',
    'unit.cavalry',
    'unit.cuirassier',
    'unit.field_cannon',
    'unit.artillery',
    'unit.ironclad',
    'unit.infantry',
    'unit.machine_gun',
    'unit.at_crew',
    'unit.tank',
    'unit.battleship',
    'unit.destroyer',
    'unit.missionary',
    'unit.great_general',
    'unit.great_admiral',
    'unit.great_scientist',
    'unit.great_engineer',
    'unit.great_merchant',
    'unit.great_artist',
  ]);
  expect(rules.order.dist).toEqual([
    'dist.seowon',
    'dist.acropolis',
    'dist.royal_navy_dockyard',
    'dist.city_center',
    'dist.campus',
    'dist.holy_site',
    'dist.encampment',
    'dist.theater_square',
    'dist.commercial_hub',
    'dist.harbor',
    'dist.industrial_zone',
    'dist.entertainment_complex',
    'dist.aqueduct',
  ]);
  expect(rules.order.bld).toEqual([
    'bld.madrasa',
    'bld.palace',
    'bld.monument',
    'bld.granary',
    'bld.sewer',
    'bld.ancient_walls',
    'bld.medieval_walls',
    'bld.renaissance_walls',
    'bld.library',
    'bld.university',
    'bld.research_lab',
    'bld.shrine',
    'bld.temple',
    'bld.amphitheater',
    'bld.art_museum',
    'bld.broadcast_center',
    'bld.barracks',
    'bld.armory',
    'bld.military_academy',
    'bld.market',
    'bld.bank',
    'bld.stock_exchange',
    'bld.lighthouse',
    'bld.shipyard',
    'bld.seaport',
    'bld.workshop',
    'bld.factory',
    'bld.power_plant',
    'bld.arena',
    'bld.zoo',
    'bld.stadium',
    'bld.meeting_house',
    'bld.wat',
    'bld.dar_e_mehr',
    'bld.stupa',
  ]);
  expect(rules.order.imp).toEqual([
    'imp.barbarian_camp',
    'imp.farm',
    'imp.mine',
    'imp.quarry',
    'imp.pasture',
    'imp.camp',
    'imp.plantation',
    'imp.fishing_boats',
    'imp.lumber_mill',
    'imp.oil_well',
    'imp.offshore_platform',
    'imp.fort',
    'imp.road',
    'imp.tribal_village',
  ]);
  expect(rules.order.res).toEqual([
    'res.wheat',
    'res.rice',
    'res.cattle',
    'res.sheep',
    'res.deer',
    'res.bananas',
    'res.stone',
    'res.copper',
    'res.fish',
    'res.crabs',
    'res.wine',
    'res.silk',
    'res.spices',
    'res.incense',
    'res.cotton',
    'res.dyes',
    'res.furs',
    'res.ivory',
    'res.salt',
    'res.silver',
    'res.diamonds',
    'res.marble',
    'res.pearls',
    'res.whales',
    'res.cinnamon',
    'res.cloves',
    'res.horses',
    'res.iron',
    'res.niter',
    'res.coal',
    'res.oil',
  ]);
  expect(rules.order.era).toEqual([
    'era.ancient',
    'era.classical',
    'era.medieval',
    'era.renaissance',
    'era.industrial',
    'era.modern',
  ]);
  expect(rules.records['bld.granary']).toMatchObject({ tech: 'tech.pottery', cost: 500 });
  expect(rules.records['bld.palace']).toMatchObject({ buildable: false, goldPurchase: false });
  expect(rules.order.tech).toEqual([
    'tech.sailing',
    'tech.astrology',
    'tech.pottery',
    'tech.mining',
    'tech.animal_husbandry',
    'tech.writing',
    'tech.masonry',
    'tech.bronze_working',
    'tech.archery',
    'tech.the_wheel',
    'tech.currency',
    'tech.drama_poetry',
    'tech.mathematics',
    'tech.iron_working',
    'tech.horseback_riding',
    'tech.shipbuilding',
    'tech.theology',
    'tech.apprenticeship',
    'tech.machinery',
    'tech.chivalry',
    'tech.education',
    'tech.castles',
    'tech.printing_press',
    'tech.banking',
    'tech.gunpowder',
    'tech.metallurgy',
    'tech.navigation',
    'tech.mass_production',
    'tech.scientific_theory',
    'tech.industrialization',
    'tech.ballistics',
    'tech.military_science',
    'tech.steam_power',
    'tech.rifling',
    'tech.electricity',
    'tech.steel',
    'tech.replaceable_parts',
    'tech.chemistry',
    'tech.combustion',
    'tech.rocketry',
    'tech.future_tech',
  ]);
  expect(rules.records['tech.writing']).toMatchObject({
    cost: 400,
    prerequisites: ['tech.pottery', 'tech.astrology'],
    unlocks: ['dist.campus', 'bld.library', 'dist.seowon', 'abl.open_borders'],
  });
  const strings: Record<string, string> = Object.assign(
    {},
    ...Object.values(readFiles(new URL('../../data/i18n/en/', import.meta.url))).map(
      (text) => JSON.parse(text) as Record<string, string>,
    ),
  );
  for (const id of Object.keys(rules.records)) {
    if (id.startsWith('religion.') || id.startsWith('quest.')) continue;
    if (id === 'attitude.agenda') continue;
    const key = id.toUpperCase().replace('.', '_');
    expect(strings[key + '_NAME']).toBeTruthy();
    if (/^(attitude|promise|casus)\./.test(id)) continue;
    expect(strings[key + '_DESC']).toBeTruthy();
  }
});

test('WP-007-AC4: shipped references are validated and deferred targets are catalog IDs', () => {
  const units = structuredClone(raw['units.json']) as { class: string }[];
  units[0]!.class = 'tech.pottery';
  expect(() => buildRuleset({ ...raw, 'units.json': units }, schemas)).toThrow(RulesetError);
  units[0]!.class = 'uclass.invalid';
  expect(() => buildRuleset({ ...raw, 'units.json': units }, schemas)).toThrow(/uclass.invalid/);
  const catalog = checkDocumentation(
    readFiles(new URL('../../../plan/repo/docs/design/', import.meta.url)),
  );
  const rules = buildRuleset(raw, schemas);
  for (const tech of rules.order.tech!) {
    for (const id of rules.records[tech]!.unlocks as string[])
      expect(catalog.ids.has(id)).toBe(true);
  }
  expect(catalog.ids.has(rules.records['unit.warrior']!.upgradesTo as string)).toBe(true);
});

test('WP-007-AC6: the pinned ruleset validates and has a reproducible byte hash', () => {
  const { 'FROZEN.json': metadata, ...frozen } = readFiles(
    new URL('../fixtures/ruleset/', import.meta.url),
  );
  expect(() =>
    buildFixtureRuleset(
      Object.fromEntries(Object.entries(frozen).map(([file, text]) => [file, JSON.parse(text)])),
    ),
  ).not.toThrow();
  expect(JSON.parse(metadata!)).toMatchObject({
    sourceHash: hashState(frozen),
    wp: expect.stringMatching(/^WP-\d{3}[a-z]?$/),
  });
});
