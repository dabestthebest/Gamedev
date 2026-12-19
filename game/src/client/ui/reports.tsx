import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Ruleset } from '#data/ruleset.ts';
import {
  cityReport,
  goldReport,
  reportDeals,
  reportUpgrades,
  resourceReport,
  wonderReport,
} from '#rules/api.ts';
import type { Command, createContext, GameState } from '#rules/api.ts';
import { keyName } from '#client/input/keymap.ts';
import { refusal } from './actionButton.tsx';
import { cityName } from './cityPanel.tsx';
import { empireDescription, empireName } from './empireContent.ts';
import { formatNum, Num } from './num.tsx';

const tabs = ['Cities', 'Units', 'Resources', 'Gold', 'Wonders', 'Deals'] as const;
type Row = {
  id: number | string;
  values: (number | string | null)[];
  cells?: Record<number, ComponentChildren>;
};
type Props = {
  state: Readonly<GameState>;
  ctx: ReturnType<typeof createContext<Ruleset>>;
  civ: number;
  needsOrders: ReadonlySet<number>;
  back: string;
  shortcut: string;
  initialTab?: (typeof tabs)[number] | undefined;
  close(): void;
  city(id: number): void;
  unit(id: number): void;
  upgrade(
    command: Extract<Command, { type: 'UpgradeUnit' }>,
    gold: number,
  ): Promise<string | undefined>;
};
const whole = (value: number) => formatNum('T10', value);
const turns = (value: number | null) => (Number.isFinite(value) ? value : null);

function Table({
  columns,
  rows,
  sortable = false,
}: {
  columns: string[];
  rows: Row[];
  sortable?: boolean;
}) {
  const [sort, setSort] = useState({ column: 0, order: 1 });
  const sorted = sortable
    ? [...rows].sort((a, b) => {
        const left = a.values[sort.column];
        const right = b.values[sort.column];
        if (left == null || right == null) return Number(left == null) - Number(right == null);
        return (
          sort.order *
          (typeof left === 'number' && typeof right === 'number'
            ? left - right
            : String(left).localeCompare(String(right)))
        );
      })
    : rows;
  return rows.length ? (
    <div class="reports-table">
      <table>
        <thead>
          <tr>
            {columns.map((name, i) => (
              <th
                key={name}
                scope="col"
                aria-sort={
                  sortable && sort.column === i
                    ? sort.order > 0
                      ? 'ascending'
                      : 'descending'
                    : undefined
                }
              >
                {sortable ? (
                  <button
                    type="button"
                    onClick={() =>
                      setSort({ column: i, order: sort.column === i ? -sort.order : 1 })
                    }
                  >
                    {name}
                  </button>
                ) : (
                  name
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(({ id, values, cells }) => (
            <tr key={id}>
              {values.map((value, i) => (
                <td key={i}>{cells?.[i] ?? value ?? '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>No entries.</p>
  );
}

export function Reports(props: Props) {
  const { state, ctx, civ, needsOrders, close } = props;
  const [tab, setTab] = useState<(typeof tabs)[number]>(props.initialTab ?? 'Cities');
  const [orders, setOrders] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const trigger = document.activeElement;
    const panel = dialog.current;
    panel?.showModal();
    panel?.querySelector('h2')?.focus();
    return () => {
      panel?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  const { rules } = ctx;
  const cityLabel = (id: number) =>
    state.cities[id] ? cityName(state.cities[id]!) : 'Unknown city';
  const civLabel = (id: number) =>
    id === civ ? 'You' : empireName(state.civs[id]?.civType ?? 'Unknown civilization');
  const upgrades = tab === 'Units' ? reportUpgrades(state, ctx, civ) : [];
  const upgradeGold = upgrades.reduce((sum, item) => sum + item.gold, 0);
  async function upgradeAll() {
    setWorking(true);
    setConfirm(false);
    let count = 0;
    const skipped: string[] = [];
    try {
      for (const { unit, gold } of upgrades) {
        const label = empireName(state.units[unit]?.type ?? 'Unknown unit');
        const reason = await props.upgrade({ type: 'UpgradeUnit', civ, unit }, gold);
        if (reason === 'ERR_UNITS_NOT_ENOUGH_GOLD') break;
        if (reason)
          skipped.push(
            `${label}: ${reason === 'quoteChanged' ? 'Upgrade quote changed' : refusal({ ok: false, reason, params: {} })}`,
          );
        else count++;
      }
      setNotice(
        `Upgraded ${count} of ${upgrades.length} units.${skipped.length ? ` Skipped: ${skipped.join('; ')}.` : ''}`,
      );
    } finally {
      setWorking(false);
    }
  }
  function content() {
    switch (tab) {
      case 'Cities': {
        const yields = ['food', 'production', 'gold', 'science', 'culture', 'faith'] as const;
        return (
          <Table
            sortable
            columns={[
              'City',
              'Population',
              ...yields.map((y) => y[0]!.toUpperCase() + y.slice(1)),
              'Growth turns',
              'Producing',
              'Turns left',
              'Housing',
              'Amenities',
              'Loyalty',
            ]}
            rows={cityReport(state, ctx, civ).map((row) => {
              const city = state.cities[row.city]!;
              const item = city.queue[0];
              const name = cityLabel(city.id);
              return {
                id: city.id,
                values: [
                  name,
                  city.population,
                  ...yields.map((y) => row.yields[y].total / 10),
                  row.growth,
                  item ? (item.kind === 'repair' ? 'Repair' : empireName(item.id)) : null,
                  turns(row.production),
                  row.housing,
                  row.amenities,
                  row.loyalty === undefined ? null : row.loyalty / 10,
                ],
                cells: {
                  0: (
                    <button type="button" onClick={() => props.city(city.id)}>
                      {name}
                    </button>
                  ),
                },
              };
            })}
          />
        );
      }
      case 'Units':
        return (
          <>
            <div class="reports-actions">
              <label>
                <input
                  type="checkbox"
                  checked={orders}
                  onChange={(event) => setOrders(event.currentTarget.checked)}
                />{' '}
                Needs orders
              </label>
              <button
                type="button"
                disabled={!upgrades.length || working}
                onClick={() => setConfirm(true)}
              >
                Upgrade all
              </button>
            </div>
            {confirm && upgrades.length > 0 && (
              <div class="reports-actions" role="group" aria-label="Confirm upgrades">
                <p>
                  Upgrade {upgrades.length} units for {whole(upgradeGold)} gold?
                </p>
                <button type="button" onClick={() => void upgradeAll()}>
                  Confirm upgrades
                </button>
                <button type="button" onClick={() => setConfirm(false)}>
                  Cancel
                </button>
              </div>
            )}
            {notice && <p role="status">{notice}</p>}
            <Table
              sortable
              columns={['Unit', 'Tile', 'HP', 'Order']}
              rows={Object.values(state.units)
                .filter((unit) => unit.owner === civ && (!orders || needsOrders.has(unit.id)))
                .map((unit) => {
                  const name = empireName(unit.type);
                  return {
                    id: unit.id,
                    values: [
                      name,
                      unit.tile,
                      unit.hp,
                      unit.order?.kind ?? (needsOrders.has(unit.id) ? 'Needs orders' : 'None'),
                    ],
                    cells: {
                      0: (
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => props.unit(unit.id)}
                        >
                          {name}
                        </button>
                      ),
                    },
                  };
                })}
            />
          </>
        );
      case 'Resources':
        return (
          <Table
            columns={[
              'Resource',
              'Class',
              'Sources',
              'Receiving cities',
              'Traded',
              'Slots',
              'Used',
              'Shortage',
            ]}
            rows={resourceReport(state, ctx, civ).map(
              ({ id, kind, sources, cities, capacity, traded }) => ({
                id,
                values: [
                  empireName(id),
                  kind,
                  sources,
                  cities.map(cityLabel).join(', ') || null,
                  traded.map(({ from }) => (from === civ ? 'Export' : 'Import')).join(', ') || null,
                  capacity?.slots ?? null,
                  capacity?.used ?? null,
                  capacity ? Math.max(0, capacity.used - capacity.slots) : null,
                ],
              }),
            )}
          />
        );
      case 'Gold': {
        const { balance, upkeep } = goldReport(state, ctx, civ);
        return (
          <>
            <p>Treasury: {whole(state.civs[civ]?.gold ?? 0)} gold</p>
            <p>
              Gold per turn: <Num value={balance} />
            </p>
            <h3>Base unit upkeep</h3>
            <Table
              columns={['Unit type', 'Gold per turn']}
              rows={[...upkeep].map(([id, cost]) => ({
                id,
                values: [empireName(id), whole(cost)],
              }))}
            />
          </>
        );
      }
      case 'Wonders':
        return (
          <Table
            columns={['Wonder', 'Era', 'Cost', 'Placement', 'Effect', 'Status']}
            rows={wonderReport(state, ctx, civ).map((wonder) => {
              const { id } = wonder;
              const row = rules.records[id]!;
              const placement =
                id === 'won.machu_picchu'
                  ? 'Mountain'
                  : (
                      row.placement as
                        | {
                            kind: string;
                            district?: string;
                            building?: string;
                            resource?: string;
                            terrains?: string[];
                          }[]
                        | undefined
                    )
                      ?.map((term) =>
                        [
                          term.kind.replace(/([A-Z])/g, ' $1').toLowerCase(),
                          ...[
                            term.district,
                            term.building,
                            term.resource,
                            ...(term.terrains ?? []),
                          ].flatMap((part) => (part ? [empireName(part)] : [])),
                        ].join(' '),
                      )
                      .join(', ');
              const status =
                wonder.status === 'built'
                  ? `Built by ${wonder.builder === null ? 'an unknown civilization' : civLabel(wonder.builder)} · Turn ${wonder.turn}`
                  : wonder.status === 'own'
                    ? `In progress here: ${cityLabel(wonder.city)} · ${whole(wonder.progress)} / ${whole(Number(row.cost))} · ${turns(wonder.turns) ?? '—'} turns`
                    : wonder.status === 'rivals'
                      ? `In progress by ${wonder.rivals} met civilizations`
                      : wonder.status === 'available'
                        ? 'Available'
                        : `Locked · ${empireName(String(row.tech))}`;
              return {
                id,
                values: [
                  empireName(id),
                  empireName(String(row.era)),
                  whole(Number(row.cost)),
                  placement || '—',
                  empireDescription(id) ?? null,
                  status,
                ],
              };
            })}
          />
        );
      case 'Deals': {
        const left = (end: number | null) =>
          end === null ? 'Open-ended' : Math.max(0, end - state.meta.turn);
        const rows: Row[] = reportDeals(state, civ).map((deal) => ({
          id: deal.id,
          values: [
            civLabel(deal.a === civ ? deal.b : deal.a),
            deal.items
              .map(({ from, item }) => {
                const name =
                  item.kind === 'resource'
                    ? empireName(item.resource)
                    : item.kind === 'city'
                      ? cityLabel(item.city)
                      : item.kind === 'openBorders'
                        ? 'Open borders'
                        : `${whole(item.amount)} gold${item.kind === 'goldPerTurn' ? ' per turn' : ''}`;
                return `${civLabel(from)}: ${name}`;
              })
              .join('; ') || deal.origin,
            left(deal.end),
          ],
        }));
        for (const { id } of state.civs) {
          if (id === civ) continue;
          const pair = state.diplomacy.pairs[`${Math.min(civ, id)}:${Math.max(civ, id)}`];
          const add = (name: string, until: number | null, suffix = '') =>
            rows.push({ id: `${id}:${name}:${suffix}`, values: [civLabel(id), name, left(until)] });
          if (pair?.friendship) add('Friendship', pair.friendship.until);
          if (pair?.defensivePact) add('Defensive pact', pair.defensivePact.until);
          if (pair?.alliance) add('Alliance', pair.alliance.endsTurn);
          if (pair?.peaceTreatyUntil != null && pair.peaceTreatyUntil > state.meta.turn)
            add('Peace treaty', pair.peaceTreatyUntil);
          for (const [from, to] of [
            [civ, id],
            [id, civ],
          ] as const)
            for (const promise of state.diplomacy.views[`${from}>${to}`]?.promises ?? [])
              if (promise.state === 'active')
                add(
                  `${civLabel(to)}: ${empireName(promise.kind)}`,
                  promise.until,
                  String(promise.made),
                );
        }
        return <Table columns={['Civilization', 'Agreement', 'Turns left']} rows={rows} />;
      }
    }
  }
  return (
    <dialog
      ref={dialog}
      class="policy-dialog reports"
      data-ui-id="reports"
      aria-labelledby="reports-title"
      onKeyDown={(event) => {
        const key = keyName(event);
        if (
          (key === 'Enter' || key === 'Space') &&
          event.target instanceof Element &&
          event.target.closest(
            'button, input, select, textarea, summary, a[href], [contenteditable]',
          )
        )
          return;
        if (key === props.back || key === props.shortcut) {
          event.preventDefault();
          event.stopPropagation();
          if (!working && !event.repeat) close();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!working) close();
      }}
    >
      <header>
        <h2 id="reports-title" tabIndex={-1}>
          Reports
        </h2>
        <button type="button" disabled={working} onClick={close}>
          Close
        </button>
      </header>
      <nav aria-label="Reports sections">
        {tabs.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === tab}
            disabled={working}
            onClick={() => {
              setTab(key);
              setConfirm(false);
            }}
          >
            {key}
          </button>
        ))}
      </nav>
      <section key={tab} aria-label={tab}>
        {content()}
      </section>
    </dialog>
  );
}
