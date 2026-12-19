import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useMemo } from 'preact/hooks';
import type { TileMark } from '#client/state/tileMark.ts';
import { cityNameText } from '#client/state/strings.ts';
import type { GameState } from '#rules/api.ts';
import type { MapAtlas } from './mapAtlas.ts';
import { maxZoom } from './camera.ts';
import {
  hexagon,
  hexIntersectsViewport,
  hexWidth,
  rowPitch,
  textureBounds,
  tileCenter,
} from './geometry.ts';
import { useCamera } from './useCamera.ts';

const terrain: Record<string, string> = {
  'ter.grassland': '#579863',
  'ter.plains': '#a7a25c',
  'ter.desert': '#c3a575',
  'ter.tundra': '#8f9e95',
  'ter.snow': '#d6e6e9',
  'ter.coast': '#267987',
  'ter.ocean': '#254967',
  'ter.lake': '#2b8194',
};
const terrains: Record<string, string> = {
  'ter.grassland': 'grass',
  'ter.desert': 'sand',
  'ter.coast': 'water',
  'ter.ocean': 'water_ocean',
  'ter.lake': 'water_lake',
};
type Fog = 'visible' | 'fogged' | 'unexplored';

export function Board({
  state,
  atlas,
  human,
  selected,
  cursor,
  jump,
  targets,
  modeTargets,
  attackTargets,
  fog,
  choose,
  contextAction,
  marks,
  inspect,
  renderMark,
  grid = true,
  ownerEmblems = false,
  edgeScroll = false,
  cameraAction,
  viewportRef,
}: {
  state: Readonly<GameState>;
  atlas?: MapAtlas | undefined;
  human: number;
  selected: number | null;
  cursor?: number | null;
  jump?: { tile: number } | undefined;
  targets: ReadonlySet<number>;
  modeTargets?: ((tile: number) => boolean) | undefined;
  attackTargets?: ReadonlySet<number>;
  fog(tile: number): Fog;
  choose(tile: number, event: MouseEvent | KeyboardEvent): void;
  contextAction?(tile: number): void;
  marks?: ReadonlyMap<number, TileMark>;
  inspect?(tile: number | null): void;
  renderMark?(mark: TileMark, layer: 'label' | 'yields'): ComponentChildren;
  grid?: boolean;
  ownerEmblems?: boolean;
  edgeScroll?: boolean;
  cameraAction?: Parameters<typeof useCamera>[5];
  viewportRef?: RefObject<SVGSVGElement | null>;
}) {
  const { map } = state;
  const jumpPoint = useMemo(() => jump && tileCenter(jump.tile, map.width), [jump, map.width]);
  const focusTile = cursor ?? selected;
  const { bounds, zoom, ...camera } = useCamera(
    map.width * 40 + 24,
    map.height * rowPitch + 18,
    focusTile === null ? null : tileCenter(focusTile, map.width),
    jumpPoint,
    edgeScroll,
    cameraAction,
  );
  const svgRef = camera.ref;
  useLayoutEffect(() => {
    if (!viewportRef) return;
    viewportRef.current = svgRef.current;
    return () => {
      viewportRef.current = null;
    };
  }, [viewportRef, svgRef]);
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    function syncScale() {
      const scale = svg?.getScreenCTM()?.a;
      if (scale && svg) {
        svg.style.setProperty('--lens-number-scale', String(1 / scale));
        const width = scale * hexWidth;
        const cutoff = Math.min(24, (width * maxZoom * 0.85) / zoom);
        svg.classList.toggle('hide-yield-labels', width < cutoff);
      }
    }
    syncScale();
    const observer = new ResizeObserver(syncScale);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [svgRef, zoom]);
  const unitTiles = new Map<number, GameState['units'][number][]>();
  for (const unit of Object.values(state.units)) {
    if (fog(unit.tile) !== 'visible') continue;
    const stack = unitTiles.get(unit.tile) ?? [];
    stack.push(unit);
    unitTiles.set(unit.tile, stack);
  }
  const shown = map.tiles.filter((_, tile) => fog(tile) !== 'unexplored').length;
  return (
    <svg
      aria-label={`Hex map, ${shown} explored tiles`}
      tabindex={0}
      style={{ touchAction: 'none' }}
      {...camera}
    >
      <defs>
        <pattern id="lens-dots" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1" fill="#172331" />
        </pattern>
        <pattern id="lens-waves" width="8" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 3Q2 0 4 3T8 3" fill="none" stroke="#172331" />
        </pattern>
        <pattern id="lens-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 6L6 0" stroke="#172331" />
        </pattern>
      </defs>
      {map.tiles.map((entry, tile) => {
        const visible = fog(tile);
        const known = visible !== 'unexplored';
        const { x, y } = tileCenter(tile, map.width);
        const stack = unitTiles.get(tile) ?? [];
        const own = stack.some((unit) => unit.owner === human);
        const city =
          visible === 'visible' && entry.city !== null ? state.cities[entry.city] : undefined;
        const memory = visible === 'fogged' ? state.civs[human]?.seen[tile] : undefined;
        const owner = visible === 'visible' ? entry.owner : memory?.owner;
        const mark = known ? marks?.get(tile) : undefined;
        const modeTarget = modeTargets?.(tile);
        const baseTerrain = known ? entry.terrain : undefined;
        const texture = baseTerrain && atlas?.[terrains[baseTerrain] ?? ''];
        const name =
          city?.tile === tile
            ? (city.customName ?? cityNameText(city.nameKey))
            : (memory?.cityCustomName ?? cityNameText(memory?.cityNameKey));
        const target = targets.has(tile);
        const attackTarget = attackTargets?.has(tile) ?? false;
        const ownCity = city?.owner === human && city.tile === tile;
        const onCamera = hexIntersectsViewport({ x, y }, bounds);
        const actionable = (target || attackTarget || own || ownCity) && onCamera;
        const inspectable = (!!mark || modeTarget) && onCamera;
        const activate = (event: MouseEvent | KeyboardEvent) => {
          inspect?.(mark ? tile : null);
          choose(tile, event);
        };
        const label =
          modeTarget && mark?.title
            ? mark.title
            : attackTarget
              ? `Preview attack on tile ${tile}`
              : target
                ? `Move to tile ${tile}`
                : ownCity
                  ? `Open city on tile ${tile}`
                  : own
                    ? `Select units on tile ${tile}`
                    : `Inspect tile ${tile}`;
        return (
          <g
            key={tile}
            data-tile={tile}
            data-cursor={tile === cursor ? 'true' : undefined}
            data-fog={visible}
            data-target={target || attackTarget ? 'true' : undefined}
            transform={`translate(${x} ${y})`}
            role={actionable || inspectable ? 'button' : undefined}
            aria-label={actionable || inspectable ? label : undefined}
            tabindex={actionable || inspectable ? 0 : undefined}
            onClick={activate}
            onContextMenu={(event) => {
              if (!contextAction) return;
              event.preventDefault();
              contextAction(tile);
            }}
            onKeyDown={(e) => {
              if (cursor != null && (e.key === 'Enter' || e.key === ' ')) return;
              if ((actionable || inspectable) && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                if (!e.repeat) activate(e);
              }
            }}
          >
            <polygon
              points={hexagon}
              fill={known ? (terrain[baseTerrain ?? ''] ?? '#657061') : '#172331'}
              stroke={
                attackTarget
                  ? '#f99060'
                  : tile === selected || target
                    ? '#ffd17b'
                    : (visible === 'visible' ? entry.owner : memory?.owner) === human
                      ? '#67d1df'
                      : grid
                        ? '#121e2b'
                        : 'none'
              }
              stroke-width={tile === selected || target || attackTarget ? 2.3 : 1}
              opacity={visible === 'fogged' ? 0.56 : 1}
            />
            {tile === cursor && (
              <polygon points={hexagon} class="tile-cursor-outline" fill="none" />
            )}
            {texture && (
              <svg
                {...textureBounds(texture)}
                viewBox={`${texture.frame.x} ${texture.frame.y} ${texture.frame.w} ${texture.frame.h}`}
                data-atlas-frame={terrains[baseTerrain!]}
                pointer-events="none"
                opacity={visible === 'fogged' ? 0.45 : 0.76}
              >
                <image href={texture.image} width="2048" height="2048" />
              </svg>
            )}
            {known && entry.relief !== 'flat' && (
              <path
                d={entry.relief === 'mountain' ? 'M-14 8 0-16 14 8Z' : 'M-12 6 Q0-13 12 6Z'}
                fill={entry.relief === 'mountain' ? '#e7e9df' : '#294834'}
                opacity=".62"
                pointer-events="none"
              />
            )}
            {mark && (
              <g class="lens-overlay" aria-hidden="true" pointer-events="none">
                {mark.tint && <polygon points={hexagon} fill={mark.tint} opacity=".35" />}
                {mark.pattern && mark.pattern !== 'emblem' && (
                  <polygon points={hexagon} fill={`url(#lens-${mark.pattern})`} opacity=".65" />
                )}
                {mark.tradeRelay && (
                  <circle r="17" fill="none" stroke="#a0ffe0" stroke-width="3">
                    <title>Trade route relay</title>
                  </circle>
                )}
                <text
                  x={modeTarget ? 0 : -14}
                  y={modeTarget ? -10 : -6}
                  text-anchor={modeTarget ? 'middle' : undefined}
                  class={
                    modeTarget || mark.adjacency || mark.ownerNumber !== undefined
                      ? 'lens-number'
                      : undefined
                  }
                >
                  {renderMark ? renderMark(mark, 'label') : mark.label}
                </text>
                <text x="6" y="-6">
                  {mark.resource}
                </text>
                <text x="-17" y="18" class="lens-number lens-yield">
                  {renderMark ? renderMark(mark, 'yields') : mark.yieldLabel}
                </text>
              </g>
            )}
            {mark?.title && <title>{mark.title}</title>}
            {mark?.pin && (
              <g class="lens-overlay">
                <title>{mark.pin.title}</title>
                <text x="13" y="9">
                  {mark.pin.label}
                </text>
              </g>
            )}
            {visible === 'visible' && state.districts.byTile[tile]?.complete === false && (
              <g class="lens-overlay" pointer-events="none">
                <title>District site</title>
                <text x="-13" y="10">
                  ⚒
                </text>
              </g>
            )}
            {name && (
              <text y="-5" text-anchor="middle" class="city-marker" pointer-events="none">
                ◆ {name}
              </text>
            )}
            {stack.length > 0 && (
              <g pointer-events="none">
                <title>{stack.map((unit) => `${unit.hp} HP`).join(', ')}</title>
                <rect
                  x="-11"
                  y="2"
                  width="22"
                  height="15"
                  rx="5"
                  fill={own ? '#133a59' : '#873b48'}
                />
                <text y="13" text-anchor="middle" class="unit-marker">
                  {stack.map((u) => u.type.split('.')[1]?.[0]?.toUpperCase()).join('·')}
                </text>
              </g>
            )}
            {ownerEmblems && (stack.length > 0 || owner != null) && (
              <text x="-14" y="-6" class="owner-emblem" pointer-events="none">
                {[...new Set(stack.length ? stack.map((unit) => unit.owner) : [owner!])]
                  .map((id) => id + 1)
                  .join('·')}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
