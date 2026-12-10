import { useEffect, useRef, useState } from 'preact/hooks';
import type { Command, GameState, routeOptions } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { cityName } from './cityPanel.tsx';
import { contentLabel } from './economyChoices.ts';
import { Num } from './num.tsx';

type Option = ReturnType<typeof routeOptions>[number];
type Mode = 'start' | 'change' | 'reassign';
type Sort = 'total' | keyof Option['yields'];
type Picker = { mode: Mode; trader: number };

type Props = {
  state: Readonly<GameState>;
  civ: number;
  capacity: number;
  feedback: string;
  initialTrader?: number;
  options(trader: number): Option[];
  isVisible(tile: number): boolean;
  preview(path: readonly number[]): void;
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

export function TradeRoutes({
  state,
  civ,
  capacity,
  feedback,
  initialTrader,
  options,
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
  const available = picker
    ? options(picker.trader)
        .filter(
          ({ origin, active }) =>
            !active &&
            (picker.mode === 'change'
              ? origin === route?.origin
              : picker.mode === 'reassign'
                ? route && origin !== route.origin
                : !route),
        )
        .sort(
          (a, b) =>
            (picker.mode === 'start' ? Number(b.origin === home) - Number(a.origin === home) : 0) ||
            score(b, sort) - score(a, sort) ||
            a.destination - b.destination ||
            a.origin - b.origin,
        )
    : [];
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
        Routes in use: {routes.length} / {capacity}
      </p>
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
                        if (!working) preview(option.path);
                      }}
                      onMouseLeave={() => preview([])}
                      onFocus={() => {
                        if (!working) preview(option.path);
                      }}
                      onBlur={() => preview([])}
                      onClick={() => void choose(option)}
                    >
                      {name(option.origin)} → {name(option.destination)}
                    </button>{' '}
                    {Object.entries(option.yields)
                      .filter(([, amount]) => amount.total !== 0)
                      .map(([kind, amount]) => (
                        <Num key={kind} label={contentLabel(kind)} value={amount} />
                      ))}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>No routes available from known cities.</p>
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
            const active = options(trader).find(({ active }) => active);
            return (
              <section key={id} aria-label={`${name(origin)} to ${name(destination)}`}>
                <h3>
                  {name(origin)} → {name(destination)}
                </h3>
                <p>
                  {active?.owner === civ ? 'Domestic' : 'International'} · Started turn {started}
                </p>
                <p>{lock ? `Locked: ${lock} ${lock === 1 ? 'turn' : 'turns'}` : 'Can change'}</p>
                {active &&
                  Object.entries(active.yields)
                    .filter(([, amount]) => amount.total !== 0)
                    .map(([kind, amount]) => (
                      <Num key={kind} label={contentLabel(kind)} value={amount} />
                    ))}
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
