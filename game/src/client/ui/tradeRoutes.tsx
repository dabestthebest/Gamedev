import { useEffect, useRef, useState } from 'preact/hooks';
import type { Command, GameState, routeDiagnostics, tradeCapacityBreakdown } from '#rules/api.ts';
import { ActionButton, refusal } from './actionButton.tsx';
import { cityName } from './cityPanel.tsx';
import { contentLabel } from './economyChoices.ts';
import { formatNum, Num } from './num.tsx';

type Diagnostic = ReturnType<typeof routeDiagnostics>[number];
type Option = Extract<Diagnostic, { ok: true }>;
type Mode = 'start' | 'change' | 'reassign';
type Sort = 'total' | keyof Option['yields'];
type Picker = { mode: Mode; trader: number };

type Props = {
  state: Readonly<GameState>;
  civ: number;
  capacity: ReturnType<typeof tradeCapacityBreakdown>;
  feedback: string;
  initialTrader?: number;
  diagnostics(trader: number, activeOnly?: boolean): Diagnostic[];
  isVisible(tile: number): boolean;
  preview(path: readonly number[], relays?: readonly number[]): void;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  submit(command: Command, message: string): Promise<boolean | undefined>;
  close(): void;
};

const pickerTitle: Record<Mode, string> = {
  start: 'Choose route',
  change: 'Change route',
  reassign: 'Reassign Trader',
};

const score = (option: Option, sort: Sort) =>
  sort === 'total'
    ? Object.values(option.yields).reduce((sum, { total }) => sum + total, 0)
    : option.yields[sort].total;

function RouteDetails({ option, name }: { option: Option; name(id: number): string }) {
  const seaGold = option.yields.gold.parts.find(({ label }) => label === 'BD_TRADE_SEA')?.value;
  return (
    <div>
      {Object.entries(option.yields)
        .filter(([, amount]) => amount.total !== 0)
        .map(([kind, amount]) => (
          <Num key={kind} label={contentLabel(kind)} value={amount} />
        ))}
      <p>
        {option.sea &&
          (seaGold ? `Sea route +${formatNum('T10', seaGold)} gold · ` : 'Sea route · ')}
        Range per leg: {option.legs.map(({ cost }) => `${cost}/${option.range}`).join(' · ')}
      </p>
      {option.partnerGold !== 0 && (
        <p>
          {name(option.destination)} gains +{formatNum('T10', option.partnerGold)} gold
        </p>
      )}
      <p>
        {option.postIn
          ? `Post in ${option.postIn} ${option.postIn === 1 ? 'turn' : 'turns'}`
          : 'Post established'}
      </p>
    </div>
  );
}

export function TradeRoutes({
  state,
  civ,
  capacity,
  feedback,
  initialTrader,
  diagnostics,
  isVisible,
  preview,
  validate,
  submit,
  close,
}: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [picker, setPicker] = useState<Picker | undefined>(() =>
    initialTrader === undefined ? undefined : { mode: 'start', trader: initialTrader },
  );
  const [sort, setSort] = useState<Sort>('total');
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const routes = Object.values(state.trade.routes).filter(({ owner }) => owner === civ);
  const idle = Object.values(state.units).filter(
    ({ owner, type, id }) =>
      owner === civ && type === 'unit.trader' && !routes.some(({ trader }) => trader === id),
  );
  const route = picker && routes.find(({ trader }) => trader === picker.trader);
  const home = picker && state.units[picker.trader]?.homeCity;
  const memory = Object.values(state.civs[civ]?.seen ?? {});
  const name = (id: number) => {
    const city = state.cities[id];
    if (city && (city.owner === civ || isVisible(city.tile))) return cityName(city);
    const seen = memory.find((tile) => tile.city === id && tile.cityPopulation !== null);
    return (
      seen?.cityCustomName ??
      (seen?.cityNameKey === 'CITY_NAME_GENERIC' ? 'Colony' : seen?.cityNameKey) ??
      'City'
    );
  };
  const open = (mode: Mode, trader: number) => {
    preview([]);
    setSort('total');
    setFailed(false);
    setPicker({ mode, trader });
  };
  const back = () => {
    preview([]);
    setPicker(undefined);
  };
  const candidates = picker
    ? diagnostics(picker.trader).filter(
        ({ origin, active }) =>
          !active &&
          (picker.mode === 'change'
            ? origin === route?.origin
            : picker.mode === 'reassign'
              ? route && origin !== route.origin
              : !route),
      )
    : [];
  const available = candidates
    .filter((option): option is Option => option.ok)
    .sort(
      (a, b) =>
        (picker?.mode === 'start' ? Number(b.origin === home) - Number(a.origin === home) : 0) ||
        score(b, sort) - score(a, sort) ||
        a.destination - b.destination ||
        a.origin - b.origin,
    );
  const unavailable = candidates.filter((option) => !option.ok);
  const previewOption = ({ path, legs }: Option) =>
    preview(
      path,
      legs.flatMap(({ relay }) => (relay ? [relay.tile] : [])),
    );
  async function choose(option: Option) {
    if (!picker || working) return;
    const unit = picker.trader;
    const commands: Command[] =
      picker.mode === 'change' && route
        ? [{ type: 'ChangeTradeRoute', civ, route: route.id, destination: option.destination }]
        : [
            ...(route ? [{ type: 'CancelTradeRoute' as const, civ, route: route.id }] : []),
            ...(option.origin !== home
              ? [{ type: 'RehomeTrader' as const, civ, unit, city: option.origin }]
              : []),
            { type: 'StartTradeRoute', civ, unit, destination: option.destination },
          ];
    setWorking(true);
    setFailed(false);
    preview([]);
    try {
      for (const command of commands) {
        if (
          !(await submit(
            command,
            `Route set: ${name(option.origin)} → ${name(option.destination)}.`,
          ))
        ) {
          setFailed(true);
          break;
        }
      }
    } finally {
      setWorking(false);
      back();
    }
  }
  const auto = (unit: number) => {
    const active = state.units[unit]?.order?.kind === 'automate';
    return (
      <ActionButton
        action={{ type: 'SetUnitOrder', civ, unit, order: active ? 'none' : 'automate' }}
        validate={validate}
        dispatch={(command) =>
          void submit(command, active ? 'Trader automation stopped.' : 'Trader automated.')
        }
      >
        {active ? 'Stop auto' : 'Auto'}
      </ActionButton>
    );
  };
  useEffect(() => {
    const dialog = panel.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  return (
    <dialog
      class="policy-dialog"
      ref={panel}
      aria-labelledby="trade-routes-title"
      onCancel={(event) => {
        event.preventDefault();
        if (working) return;
        if (picker) back();
        else close();
      }}
    >
      <h2 id="trade-routes-title" tabIndex={-1}>
        Trade routes
      </h2>
      <p>
        Routes in use: {routes.length} / {capacity.total}
      </p>
      <details>
        <summary>Trade capacity breakdown</summary>
        {capacity.parts.length ? (
          <ul>
            {capacity.parts.map(({ label, value, params }, index) => (
              <li key={index}>
                {label === 'BD_TRADE_CAP_BASE'
                  ? 'Base'
                  : typeof params.city === 'number'
                    ? `${name(params.city)} (${contentLabel(String(params.district))})`
                    : contentLabel(label)}
                : {value > 0 ? '+' : ''}
                {value}
              </li>
            ))}
          </ul>
        ) : (
          <p>No trade capacity.</p>
        )}
      </details>
      {picker ? (
        <section aria-label={pickerTitle[picker.mode]}>
          <h3>{pickerTitle[picker.mode]}</h3>
          {available.length > 0 ? (
            <>
              <label>
                Sort by{' '}
                <select
                  value={sort}
                  onChange={(event) => setSort(event.currentTarget.value as Sort)}
                >
                  <option value="total">Total yield</option>
                  {Object.keys(available[0]!.yields).map((kind) => (
                    <option key={kind} value={kind}>
                      {contentLabel(kind)}
                    </option>
                  ))}
                </select>
              </label>
              <ul>
                {available.map((option) => (
                  <li key={`${option.origin}:${option.destination}`}>
                    <button
                      type="button"
                      disabled={working}
                      onMouseEnter={() => {
                        if (!working) previewOption(option);
                      }}
                      onMouseLeave={() => preview([])}
                      onFocus={() => {
                        if (!working) previewOption(option);
                      }}
                      onBlur={() => preview([])}
                      onClick={() => void choose(option)}
                    >
                      {name(option.origin)} → {name(option.destination)}
                    </button>{' '}
                    <RouteDetails option={option} name={name} />
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>No routes available from known cities.</p>
          )}
          {unavailable.length > 0 && (
            <ul aria-label="Unavailable routes">
              {unavailable.map((option) => (
                <li key={`${option.origin}:${option.destination}`}>
                  <button type="button" disabled>
                    {name(option.origin)} → {name(option.destination)}
                  </button>
                  <p>
                    {refusal(option)}
                    {option.suggestedRelay !== null &&
                      ` A trading post in ${name(option.suggestedRelay)} would relay this route.`}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <button type="button" disabled={working} onClick={back}>
            Back to routes
          </button>
        </section>
      ) : (
        <>
          {failed && <p role="status">Could not complete the route: {feedback}</p>}
          {idle.map(({ id, homeCity }) => (
            <section key={id} aria-label={`Idle Trader ${id}`}>
              <p>Idle Trader — {homeCity == null ? 'No home city' : name(homeCity)}</p>
              <button type="button" onClick={() => open('start', id)}>
                Choose route
              </button>{' '}
              {auto(id)}
            </section>
          ))}
          {routes.map(({ id, trader, origin, destination, lockedUntil, started }) => {
            const lock = Math.max(0, lockedUntil - state.meta.turn);
            const active = diagnostics(trader, true).find(
              (option): option is Option => option.active && option.ok,
            );
            return (
              <section key={id} aria-label={`${name(origin)} to ${name(destination)}`}>
                <h3>
                  {name(origin)} → {name(destination)}
                </h3>
                <p>
                  {active?.owner === civ ? 'Domestic' : 'International'} · Started turn {started}
                </p>
                <p>{lock ? `Locked: ${lock} ${lock === 1 ? 'turn' : 'turns'}` : 'Can change'}</p>
                {active && <RouteDetails option={active} name={name} />}
                <div>
                  <button type="button" disabled={lock > 0} onClick={() => open('change', trader)}>
                    Change
                  </button>{' '}
                  <button
                    type="button"
                    disabled={lock > 0}
                    onClick={() => open('reassign', trader)}
                  >
                    Reassign
                  </button>{' '}
                  {auto(trader)}
                </div>
              </section>
            );
          })}
          {!routes.length && !idle.length && <p>No Traders.</p>}
        </>
      )}
      <button type="button" disabled={working} onClick={close}>
        Close trade routes
      </button>
    </dialog>
  );
}
