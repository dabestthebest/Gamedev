/** @jsxImportSource preact */
import { useEffect, useState } from 'preact/hooks';
import {
  adjacency,
  canBuildImprovement,
  districtPlacement,
  foundingPreview,
  isSource,
  isWater,
  resourceVisible,
  siteValue,
  tileYield,
  traderRange,
} from '#rules/api.ts';
import type { createContext, GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { TileMark } from '#client/state/tileMark.ts';
import { empireName } from './empireContent.ts';
import { formatNum, Num } from './num.tsx';

const lenses = [
  'Settler',
  'Adjacency',
  'Resources',
  'Builder',
  'Borders',
  'Trade',
  'Religion',
  'Loyalty',
] as const;
const deferred = { 7: 'deferred-to-WP-115', 8: 'deferred-to-WP-113' } as const;
const legends = [
  'No tint: inland without fresh water',
  'Best placeable district and its adjacency bonus',
  '',
  '⚒ Available improvement · ◇ Unimproved resource · × Pillaged',
  'Owner tint and owner number',
  'Route tint and owner number · ◆ Trading post · · Trader range',
];
const palette = ['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#f0e442', '#d55e00'];
const ramps = {
  Off: ['#009e73', '#f0e442', '#d55e00'],
  Deuteranopia: ['#5aa0ff', '#cccccc', '#e69f00'],
  Protanopia: ['#5aa0ff', '#cccccc', '#e69f00'],
  Tritanopia: ['#009e73', '#cccccc', '#d55e00'],
} as const;
type ColourBlind = keyof typeof ramps;
const foundingStyles = [
  ['Fresh water', '+', 'dots'],
  ['Coast', '≈', 'waves'],
  ['Invalid', '×', 'hatch'],
] as const;
const resourceStyles = [
  ['◇', 'Bonus'],
  ['◆', 'Luxury'],
  ['▲', 'Strategic'],
  ['✓', 'Owned source'],
] as const;
const yieldStyles = ['Food', 'Production', 'Gold', 'Science', 'Culture', 'Faith'] as const;
const settingsKey = 'map-lens-toggles';
const defaults = { yields: false, resources: true, grid: true, strategic: false };
type Toggles = typeof defaults;
type Unit = GameState['units'][number];
type District = Extract<GameState['cities'][number]['queue'][number], { kind: 'district' }>['id'];
type Improvement = Extract<Parameters<typeof canBuildImprovement>[3], string>;

export function useMapLenses(settler: Unit | undefined) {
  const [choice, setChoice] = useState<{ id: number; settler?: number }>();
  const [toggles, setToggles] = useState<Toggles>(() => {
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem(settingsKey) ?? '{}') };
    } catch {
      return defaults;
    }
  });
  const [colourBlind, setColourBlind] = useState<ColourBlind>(() => {
    try {
      const saved = localStorage.getItem('map-colour-blind');
      if (saved && Object.hasOwn(ramps, saved)) return saved as ColourBlind;
    } catch {
      return 'Off';
    }
    return 'Off';
  });
  useEffect(() => {
    document.documentElement.dataset.colourBlind = colourBlind.toLowerCase();
    try {
      localStorage.setItem('map-colour-blind', colourBlind);
    } catch {
      return;
    }
  }, [colourBlind]);
  const active =
    choice?.id === 0 && choice.settler !== settler?.id
      ? Number(!!settler)
      : (choice?.id ?? Number(!!settler));
  useEffect(() => {
    setChoice((previous) =>
      previous?.id === 0 && previous.settler !== settler?.id ? undefined : previous,
    );
  }, [settler?.id]);
  function choose(id: number) {
    setChoice({ id, ...(settler ? { settler: settler.id } : {}) });
  }
  function toggle(key: keyof Toggles) {
    const next = { ...toggles, [key]: !toggles[key] };
    setToggles(next);
    try {
      localStorage.setItem(settingsKey, JSON.stringify(next));
    } catch {
      return;
    }
  }
  return { active, choose, toggles, toggle, colourBlind, setColourBlind };
}

export function LensBar({
  active,
  choose,
  toggles,
  toggle,
  colourBlind,
  setColourBlind,
  marks,
  districts,
  district,
  selectDistrict,
}: ReturnType<typeof useMapLenses> & {
  districts: readonly string[];
  district: string;
  selectDistrict(id: string): void;
  marks: ReadonlyMap<number, TileMark>;
}) {
  const ownerStyles = new Map(
    [...marks.values()].flatMap(({ ownerNumber, tint }) =>
      ownerNumber !== undefined && tint ? [[ownerNumber, tint] as const] : [],
    ),
  );
  const showResources = toggles.resources || active === 3;
  return (
    <div class="lens-bar" aria-label="Map lenses">
      <label>
        Map lens{' '}
        <select value={active} onChange={(event) => choose(Number(event.currentTarget.value))}>
          <option value={0}>None (0)</option>
          {lenses.map((name, i) => {
            const owner = i === 6 ? deferred[7] : i === 7 ? deferred[8] : undefined;
            return (
              <option key={name} value={i + 1} disabled={!!owner}>
                {name} ({i + 1}){owner && ` · ${owner}`}
              </option>
            );
          })}
        </select>
      </label>
      <label>
        Colour-blind mode{' '}
        <select
          value={colourBlind}
          onChange={(event) => setColourBlind(event.currentTarget.value as ColourBlind)}
        >
          {Object.keys(ramps).map((mode) => (
            <option key={mode}>{mode}</option>
          ))}
        </select>
      </label>
      {active === 2 && (
        <label>
          District{' '}
          <select value={district} onChange={(event) => selectDistrict(event.currentTarget.value)}>
            <option value="">Any district</option>
            {districts.map((id) => (
              <option key={id} value={id}>
                {empireName(id)}
              </option>
            ))}
          </select>
        </label>
      )}
      {(
        [
          ['yields', 'Yields (Y)'],
          ['resources', 'Resource icons (Q)'],
          ['grid', 'Grid (G)'],
          ['strategic', 'Strategic view (\\)'],
        ] as const
      ).map(([key, name]) => (
        <button key={key} type="button" aria-pressed={toggles[key]} onClick={() => toggle(key)}>
          {name}
        </button>
      ))}
      {(active > 0 || toggles.yields || showResources) && (
        <div class="lens-legend" aria-label="Lens legend">
          {active === 1 &&
            foundingStyles.map(([name, glyph, pattern], i) => (
              <span key={name}>
                <i
                  class={`lens-swatch ${pattern}`}
                  style={{ backgroundColor: ramps[colourBlind][i] }}
                >
                  {glyph}
                </i>
                {name}
              </span>
            ))}
          {[...ownerStyles]
            .sort(([a], [b]) => a - b)
            .map(([owner, tint]) => (
              <span key={owner}>
                <i class="lens-swatch emblem" style={{ backgroundColor: tint }}>
                  <Num value={owner} />
                </i>
                Owner <Num value={owner} />
              </span>
            ))}
          {!!legends[active - 1] && <span>{legends[active - 1]}</span>}
          {showResources &&
            resourceStyles.map(([glyph, name]) => (
              <span key={name}>
                {glyph} {name}
              </span>
            ))}
          {toggles.yields && (
            <span>
              Yields: {yieldStyles.map((name) => `${name[0]!.toLowerCase()} ${name}`).join(' · ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function lensMarks(
  state: Readonly<GameState>,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  civ: number,
  fog: (tile: number) => 'visible' | 'fogged' | 'unexplored',
  active: number,
  toggles: Toggles,
  districtFilter: string,
  unit?: Unit,
  colourBlind: ColourBlind = 'Off',
) {
  const { rules } = ctx;
  const marks = new Map<number, TileMark>();
  const routeTiles = new Map<number, number>();
  const range =
    active === 6 && unit?.type === 'unit.trader' && unit.homeCity != null
      ? traderRange(state, rules, civ, unit.homeCity)
      : undefined;
  if (active === 6)
    for (const route of Object.values(state.trade.routes))
      for (const tile of route.path)
        if (route.owner === civ || fog(tile) === 'visible') routeTiles.set(tile, route.owner);
  const builders =
    unit?.type === 'unit.builder'
      ? [unit]
      : Object.values(state.units).filter(
          ({ type, owner, moves, charges }) =>
            type === 'unit.builder' && owner === civ && moves > 0 && charges > 0,
        );
  for (const [tile, terrain] of state.map.tiles.entries()) {
    const visibility = fog(tile);
    if (visibility === 'unexplored') continue;
    const visible = visibility === 'visible';
    const view = visible ? terrain : state.civs[civ]?.seen[tile];
    const owner = view?.owner;
    const resource =
      view?.resource && resourceVisible(state, rules, view.resource, civ) ? view.resource : null;
    const mark: TileMark = {};
    if (resource && (toggles.resources || active === 3)) {
      const kind = rules.records[resource]?.class;
      mark.resource =
        resourceStyles[kind === 'strategic' ? 2 : kind === 'luxury' ? 1 : 0][0] +
        (visible && isSource(state, ctx, tile, civ) ? resourceStyles[3][0] : '');
      mark.title = empireName(resource);
      mark.content = resource;
    }
    if (toggles.yields) {
      const amounts = tileYield(state, ctx, tile, civ, 'worked', visibility);
      mark.yields = amounts;
      mark.yieldLabel = Object.entries(amounts)
        .flatMap(([kind, n]) => (n.total ? [`${formatNum(n.unit, n.total)}${kind[0]}`] : []))
        .join(' ');
    }
    if (active === 1 && !isWater(state, tile)) {
      const site = foundingPreview(state, ctx, civ, tile, fog);
      const style = !site.ok ? 2 : site.freshWater ? 0 : site.coastal ? 1 : null;
      if (style !== null)
        Object.assign(mark, {
          tint: ramps[colourBlind][style],
          label: foundingStyles[style][1],
          pattern: foundingStyles[style][2],
        });
      if (!site.ok) mark.title = site.reason;
      else {
        const score = siteValue(state, ctx, civ, tile, fog);
        mark.founding = { score, housing: site.housing, claimed: site.claimed.length };
        const parts = score.parts.map(({ label, value }) => `${label}: ${value}`);
        mark.title = [
          `Site value: ${score.total}`,
          ...parts,
          `Water housing: ${site.housing}`,
          `Known claims: ${site.claimed.length} tiles`,
        ].join(' · ');
      }
    } else if (active === 2 && visible && owner === civ && terrain.city !== null) {
      const city = state.cities[terrain.city];
      const options = districtFilter ? [districtFilter] : (rules.order.dist ?? []);
      let best: { id: string; value: ReturnType<typeof adjacency> } | undefined;
      if (city)
        for (const id of options) {
          if (
            !districtPlacement(
              state,
              ctx,
              city,
              { kind: 'district', id: id as District, tile },
              state.districts.byTile,
            ).ok
          )
            continue;
          const value = adjacency(state, ctx, civ, id as District, tile);
          if (!best || value.total > best.value.total) best = { id, value };
        }
      if (best)
        Object.assign(mark, {
          label: `+${formatNum('T10', best.value.total)} ▦`,
          title: empireName(best.id),
          content: best.id,
          adjacency: best.value,
        });
    } else if (active === 4 && visible && owner === civ) {
      const embarked = isWater(state, tile);
      const available = (rules.order.imp ?? []).find((id) =>
        builders.some(
          (builder) =>
            canBuildImprovement(state, ctx, { ...builder, tile, embarked }, id as Improvement).ok,
        ),
      );
      if (view?.pillaged) mark.label = '×';
      else if (available)
        Object.assign(mark, {
          label: resource && !view?.improvement ? '◇⚒' : '⚒',
          title: empireName(available),
          content: available,
        });
      else if (resource && !view?.improvement) mark.label = '◇';
    } else if (
      active === 5 &&
      owner != null &&
      (owner === civ ||
        state.diplomacy.pairs[`${Math.min(owner, civ)}:${Math.max(owner, civ)}`]?.met != null)
    ) {
      Object.assign(mark, {
        tint: palette[owner % palette.length],
        label: String(owner + 1),
        ownerNumber: owner + 1,
        pattern: 'emblem',
      });
    } else if (active === 6) {
      const route = routeTiles.get(tile);
      const post =
        view?.city != null &&
        state.cities[view.city]?.tile === tile &&
        state.trade.posts[view.city]?.includes(civ);
      if (route !== undefined)
        Object.assign(mark, {
          tint: palette[route % palette.length],
          label: String(route + 1),
          ownerNumber: route + 1,
          pattern: 'emblem',
        });
      if (post) {
        mark.label = mark.label ? `${mark.label} ◆` : '◆';
        mark.tradingPost = true;
      } else if (range?.has(tile) && !mark.label) mark.label = '·';
    }
    if (Object.keys(mark).length) marks.set(tile, mark);
  }
  return marks;
}
