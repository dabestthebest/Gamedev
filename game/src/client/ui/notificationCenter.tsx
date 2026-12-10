import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { notificationLevel } from './notificationEvents.ts';
import type {
  NotificationEntry,
  NotificationLevel,
  NotificationLevels,
  NotificationTarget,
} from './notificationEvents.ts';

const toastMs = 4000;
const logTurns = 20;
const maxSlots = 6;
const levels = ['popup', 'toast', 'log', 'off'] as const;
const routeChangeLevels = ['log', 'off'] as const;
const labels = {
  warDeclaredOnYou: 'Declarations of war against you',
  routeEnded: 'Trade route losses',
  cityGrew: 'City growth',
  postEstablished: 'Trading posts and plunder',
  routeStarted: 'Trade route changes',
} satisfies Record<NotificationEntry['kind'], string>;
const counts = {
  warDeclaredOnYou: (count: number) => `${count} declarations of war`,
  routeEnded: (count: number) => `${count} trade routes ended`,
  cityGrew: (count: number) => `${count} cities grew`,
  postEstablished: (count: number) => `${count} trade events`,
  routeStarted: (count: number) => `${count} trade route changes`,
} satisfies Record<NotificationEntry['kind'], (count: number) => string>;
const storageKey = 'notificationLevels';

function loadLevels() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}') as NotificationLevels;
    return Object.fromEntries(
      Object.keys(labels).flatMap((key) => {
        const kind = key as NotificationEntry['kind'];
        const level = stored?.[kind];
        return level && levels.includes(level)
          ? [[kind, kind === 'routeStarted' ? notificationLevel(kind, stored) : level]]
          : [];
      }),
    ) as NotificationLevels;
  } catch {
    return {};
  }
}

type Card = { entries: NotificationEntry[]; expires: number | null | undefined };
const keyOf = ({ turn, kind, group }: NotificationEntry) => JSON.stringify([turn, kind, group]);

export function useNotifications() {
  const [preferences, setPreferences] = useState(loadLevels);
  const latestPreferences = useRef(preferences);
  const [log, setLog] = useState<NotificationEntry[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState<NotificationEntry[]>([]);
  const [summaryOpen, setSummaryOpen] = useState(false);
  useEffect(() => {
    const expiry = Math.min(...cards.map(({ expires }) => expires ?? Infinity));
    if (!Number.isFinite(expiry)) return;
    const timer = window.setTimeout(
      () =>
        setCards((list) => list.filter(({ expires }) => expires == null || expires > Date.now())),
      Math.max(0, expiry - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [cards]);

  const startShownToasts = useCallback((shown: readonly Card[]) => {
    if (!shown.some(({ expires }) => expires === undefined)) return;
    const expires = Date.now() + toastMs;
    setCards((list) =>
      list.map((card) =>
        card.expires === undefined && shown.includes(card) ? { ...card, expires } : card,
      ),
    );
  }, []);

  function deliver(entries: NotificationEntry[], turn: number) {
    const now = Date.now();
    const minTurn = turn - logTurns + 1;
    setLog((list) => [...list, ...entries].filter((entry) => entry.turn >= minTurn));
    setCards((list) => {
      const active = new Map(
        list
          .filter(({ expires }) => expires == null || expires > now)
          .reverse()
          .map((card) => [keyOf(card.entries[0]!), card]),
      );
      for (const entry of entries) {
        if (entry.level === 'log') continue;
        const key = keyOf(entry);
        const previous = active.get(key);
        active.delete(key);
        active.set(key, {
          entries: [...(previous?.entries ?? []), entry],
          expires: entry.level === 'popup' || previous?.expires === null ? null : undefined,
        });
      }
      return [...active.values()].reverse();
    });
  }
  function summarize(entries: NotificationEntry[]) {
    setSummary(entries);
    setSummaryOpen(entries.length > 0);
  }
  return {
    cards,
    log,
    open,
    setOpen,
    summary,
    summaryOpen: summaryOpen && summary.length > 0,
    setSummaryOpen,
    summarize,
    preferences,
    currentPreferences: () => latestPreferences.current,
    deliver,
    startShownToasts,
    dismiss(card: Card, all: boolean) {
      const first = card.entries[0]!;
      setCards((list) =>
        list.filter(({ entries: [entry] }) =>
          all ? entry!.kind !== first.kind : keyOf(entry!) !== keyOf(first),
        ),
      );
    },
    change(kind: NotificationEntry['kind'], level: NotificationLevel | 'default') {
      const next = { ...latestPreferences.current };
      if (level === 'default') delete next[kind];
      else next[kind] = level;
      latestPreferences.current = next;
      setPreferences(next);
      if (notificationLevel(kind, next) === 'off') {
        setCards((list) => list.filter(({ entries: [first] }) => first!.kind !== kind));
        setLog((list) => list.filter((entry) => entry.kind !== kind));
        setSummary((list) => list.filter((entry) => entry.kind !== kind));
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Preferences remain available for this session.
      }
    },
    reset(entries: NotificationEntry[] = [], turn = 1) {
      setLog(entries.filter((entry) => entry.turn >= turn - logTurns + 1));
      setCards([]);
      setOpen(false);
      summarize([]);
    },
  };
}

type Center = ReturnType<typeof useNotifications>;
const glyph = { city: '⌂', leader: '⚑', trade: '⇄' };
const slotsForViewport = () =>
  Math.max(1, Math.min(maxSlots, Math.floor((window.innerHeight - 376) / 48)));

export function NotificationStack({
  center,
  jump,
}: {
  center: Center;
  jump(target: NotificationTarget): void;
}) {
  const [slots, setSlots] = useState(slotsForViewport);
  useEffect(() => {
    const resize = () => setSlots(slotsForViewport());
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const { cards, startShownToasts } = center;
  const visible = cards.length > slots ? slots - 1 : cards.length;
  const overflow = cards.length - visible;
  useEffect(() => startShownToasts(cards.slice(0, visible)), [cards, startShownToasts, visible]);
  if (!cards.length) return null;
  return (
    <section class="notification-stack" aria-label="Notifications" aria-live="polite">
      {cards.slice(0, visible).map((card) => {
        const first = card.entries[0]!;
        return (
          <article
            key={keyOf(first)}
            class={card.entries.some(({ urgent }) => urgent) ? 'notification-urgent' : ''}
            onContextMenu={(event) => {
              event.preventDefault();
              center.dismiss(card, false);
            }}
          >
            <button
              type="button"
              class="notification-jump"
              onClick={() => {
                center.dismiss(card, false);
                jump(first.target);
              }}
            >
              <span aria-hidden="true">{glyph[first.target.screen]} </span>
              {card.entries.length > 1 ? counts[first.kind](card.entries.length) : first.text}
            </button>
            <details>
              <summary aria-label={`Actions for ${first.text}`}>⋯</summary>
              <div class="notification-actions">
                {card.entries.length > 1 && (
                  <ul>
                    {card.entries.map((entry) => (
                      <li key={entry.seq}>{entry.text}</li>
                    ))}
                  </ul>
                )}
                <button type="button" onClick={() => center.dismiss(card, false)}>
                  Dismiss
                </button>
                <button type="button" onClick={() => center.dismiss(card, true)}>
                  Dismiss all of this kind
                </button>
              </div>
            </details>
          </article>
        );
      })}
      {overflow > 0 && (
        <button
          type="button"
          onClick={() => {
            center.setOpen(true);
            startShownToasts(cards.slice(visible));
          }}
        >
          +{overflow} more
        </button>
      )}
    </section>
  );
}

export function NotificationLog({
  center,
  jump,
}: {
  center: Center;
  jump(target: NotificationTarget): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  const close = () => center.setOpen(false);
  const groups = new Map<string, [NotificationEntry, ...NotificationEntry[]]>();
  for (const entry of center.log) {
    const key = keyOf(entry);
    const entries = groups.get(key);
    if (entries) entries.push(entry);
    groups.delete(key);
    groups.set(key, entries ?? [entry]);
  }
  const jumpButton = (entry: NotificationEntry, text = entry.text) => (
    <button
      type="button"
      onClick={() => {
        close();
        jump(entry.target);
      }}
    >
      {text}
    </button>
  );
  return (
    <dialog
      ref={ref}
      class="policy-dialog notification-log"
      aria-labelledby="notification-log-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="notification-log-title">Notification log</h2>
      <button type="button" onClick={close}>
        Close notification log
      </button>
      {center.summary.length > 0 && (
        <button
          type="button"
          onClick={() => {
            close();
            center.setSummaryOpen(true);
          }}
        >
          Since your last turn
        </button>
      )}
      <details>
        <summary>Notification levels</summary>
        {Object.entries(labels).map(([key, label]) => {
          const kind = key as NotificationEntry['kind'];
          return (
            <label key={kind}>
              {label}
              <select
                value={center.preferences[kind] ?? 'default'}
                onChange={(event) =>
                  center.change(kind, event.currentTarget.value as NotificationLevel | 'default')
                }
              >
                <option value="default">Default</option>
                {(kind === 'routeStarted' ? routeChangeLevels : levels).map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      </details>
      {center.log.length ? (
        <ol reversed>
          {[...groups.values()].reverse().map(([entry, ...rest]) => (
            <li key={keyOf(entry)}>
              Turn {entry.turn}{' '}
              {jumpButton(entry, rest.length ? counts[entry.kind](rest.length + 1) : entry.text)}
              {rest.length > 0 && (
                <details>
                  <summary>Details</summary>
                  <ul>
                    {[entry, ...rest].map((item) => (
                      <li key={item.seq}>{jumpButton(item)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p>No notifications yet.</p>
      )}
    </dialog>
  );
}

export function TurnSummary({
  center,
  jump,
  cityOpen,
}: {
  center: Center;
  jump(target: NotificationTarget): void;
  cityOpen: boolean;
}) {
  if (!center.summaryOpen) return null;
  return (
    <section
      class={cityOpen ? 'turn-summary turn-summary-offset' : 'turn-summary'}
      aria-label="Since your last turn"
    >
      <h2>Since your last turn</h2>
      <button type="button" onClick={() => center.setSummaryOpen(false)}>
        Close turn summary
      </button>
      {(Object.keys(labels) as NotificationEntry['kind'][]).map((kind) => {
        const entries = center.summary.filter((entry) => entry.kind === kind);
        if (!entries.length) return null;
        const row = (entry: NotificationEntry) => (
          <li key={entry.seq}>
            <button type="button" onClick={() => jump(entry.target)}>
              {entry.text}
            </button>
          </li>
        );
        return (
          <section key={kind}>
            <h3>{labels[kind]}</h3>
            <ul>{entries.slice(0, 5).map(row)}</ul>
            {entries.length > 5 && (
              <details>
                <summary>+${entries.length - 5} more</summary>
                <ul>{entries.slice(5).map(row)}</ul>
              </details>
            )}
          </section>
        );
      })}
    </section>
  );
}
