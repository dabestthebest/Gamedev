import { hexDistance, tileOffset, toAxial } from '#core/hex.ts';
import {
  adjacency,
  adjacencyDelta,
  districtPlacements,
  tilePrice,
  validateCommand,
} from '#rules/api.ts';
import type { AssumedSite, Command, DistrictTypeId, GameState, createContext } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { contentLabel } from './economyChoices.ts';
import { refusal } from './actionButton.tsx';

type City = GameState['cities'][number];
type Context = ReturnType<typeof createContext<Ruleset>>;
type Queue = Extract<Command, { type: 'SetQueue' }>;
type Purchase = Extract<Command, { type: 'PurchaseTile' }>;
export type QueueModifiers = Pick<MouseEvent, 'shiftKey' | 'ctrlKey' | 'metaKey'>;
export type CityMapMode = { kind: 'purchase' | 'pin' } | { kind: 'district'; id: DistrictTypeId };

export function queuePlacement(
  entry: ReturnType<typeof districtTiles>[number],
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  modifiers: QueueModifiers,
) {
  const insert = modifiers.ctrlKey || modifiers.metaKey;
  if ((!insert && !modifiers.shiftKey) || entry.placementReason) return entry;
  const command = {
    ...entry.command,
    items: insert ? [entry.item, ...city.queue] : [...city.queue, entry.item],
  };
  const max = ctx.rules.constants.ARCH!.MAX_QUEUE_ITEMS!;
  if (command.items.length > max)
    return { ...entry, command, reason: `Queue full (${max} / ${max})` };
  const validation = entry.buy ? undefined : validateCommand(state, command, ctx);
  return {
    ...entry,
    command,
    reason: validation && !validation.ok ? refusal(validation) : undefined,
  };
}

export async function submitPlacement(
  entry: Pick<ReturnType<typeof districtTiles>[number], 'buy' | 'command'>,
  dispatch: (command: Command, message: string) => Promise<boolean | undefined>,
) {
  if (entry.buy && !(await dispatch(entry.buy.command, 'Tile purchased.'))) return false;
  return dispatch(entry.command, 'District site placed.');
}

export function purchaseTiles(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  known: (tile: number) => boolean,
) {
  const { width } = state.map;
  const center = toAxial(tileOffset(city.tile, width));
  return new Map(
    state.map.tiles.flatMap((_, tile) => {
      if (!known(tile)) return [];
      const command: Purchase = { type: 'PurchaseTile', civ: city.owner, city: city.id, tile };
      const validation = validateCommand(state, command, ctx);
      if (!validation.ok && validation.reason !== 'ERR_CITY_NOT_ENOUGH_GOLD') return [];
      return [
        [
          tile,
          {
            command,
            validation,
            price: tilePrice(state, ctx, city, tile),
            claimOnly:
              hexDistance(center, toAxial(tileOffset(tile, width))) >
              ctx.rules.constants.CITY!.WORK_RADIUS!,
          },
        ],
      ] as const;
    }),
  );
}

export function districtTiles(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  id: DistrictTypeId,
  known: (tile: number) => boolean,
) {
  const purchases = purchaseTiles(state, ctx, city, known);
  const prospective = new Map(
    districtPlacements(state, ctx, city, id, { assumeOwned: true }).map((row) => [
      row.tile,
      row.valid,
    ]),
  );
  const assumed = Object.entries(state.districts.pins[city.owner] ?? {}).map(([tile, kind]) => ({
    tile: Number(tile),
    kind,
  })) satisfies AssumedSite[];
  return districtPlacements(state, ctx, city, id)
    .filter(({ tile }) => known(tile))
    .map((row) => {
      const { tile } = row;
      const buy = !row.valid && prospective.get(tile) ? purchases.get(tile) : undefined;
      const item = { kind: 'district', id, tile } as const;
      const command: Queue = {
        type: 'SetQueue',
        civ: city.owner,
        city: city.id,
        repeat: city.repeat,
        items: [item, ...city.queue.slice(1)],
      };
      const validation = row.valid ? validateCommand(state, command, ctx) : undefined;
      const placementReason =
        buy && !buy.validation.ok
          ? refusal(buy.validation)
          : !row.valid && !buy
            ? refusal({ ok: false, reason: row.reason, params: {} })
            : undefined;
      const reason = validation && !validation.ok ? refusal(validation) : placementReason;
      const neighbors = assumed.filter((site) => site.tile !== tile);
      return {
        tile,
        item,
        placementReason,
        buy,
        reason,
        command,
        line: !reason ? adjacency(state, ctx, city.owner, id, tile, neighbors, known) : undefined,
      };
    });
}

export function placementDetails(
  state: Readonly<GameState>,
  ctx: Context,
  city: City,
  id: DistrictTypeId,
  tile: number,
) {
  const ground = state.map.tiles[tile]!;
  const pins = Object.entries(state.districts.pins[city.owner] ?? {}).map(([at, kind]) => ({
    tile: Number(at),
    kind,
  }));
  return [
    ...[ground.feature === 'feat.floodplains' ? null : ground.feature, ground.improvement].flatMap(
      (id) => (id ? [`Removes ${contentLabel(id)}`] : []),
    ),
    ...(ground.resource && ctx.rules.records[ground.resource]?.class === 'bonus'
      ? [`Removes ${contentLabel(ground.resource)} — Harvest first`]
      : []),
    ...adjacencyDelta(state, ctx, city.owner, id, tile, pins).map(
      ({ kind, before, after }) => `${contentLabel(kind)} ${before / 10} → ${after / 10}`,
    ),
  ].join(' · ');
}
