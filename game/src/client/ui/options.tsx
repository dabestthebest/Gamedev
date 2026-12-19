import { useRef, useState } from 'preact/hooks';
import { sounds } from '#client/audio/catalogue.ts';
import { binding, bindings, keyName } from '#client/input/keymap.ts';
import type { Binding } from '#client/input/keymap.ts';
import { defaults, settingChoices } from '#client/state/settings.ts';
import type { Settings, SettingKey } from '#client/state/settings.ts';
import { strings } from '#client/state/strings.ts';
import { notificationLabels } from './notificationCenter.tsx';
import type { NotificationEntry, NotificationLevel } from './notificationEvents.ts';

const key = (name: string) => name.replace(/([A-Z])/g, '_$1').toUpperCase();
const hasAmbience = Object.values(sounds).some(({ bus }) => bus === 'ambience');
const bindingLabel = (name: Binding) =>
  strings['KEY_' + key(name)] ??
  name.replace(/^.|[A-Z0-9]/g, (part, index) =>
    index === 0 ? part.toUpperCase() : ' ' + part.toLowerCase(),
  );
type Tab = keyof typeof settingChoices;

export function useOptions(
  settings: Settings,
  update: (patch: Partial<Settings>) => void,
  changeNotification: (
    kind: NotificationEntry['kind'],
    level: NotificationLevel | 'default',
  ) => void,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>('Gameplay');
  const [conflict, setConflict] = useState<{ action: Binding; other: Binding; shortcut: string }>();
  const [reserved, setReserved] = useState<string>();
  function rebind(action: Binding, shortcut: string) {
    const other = (Object.keys(bindings) as Binding[]).find(
      (candidate) => candidate !== action && binding(settings.keymap, candidate) === shortcut,
    );
    const fixed =
      shortcut === 'Enter'
        ? 'End turn'
        : shortcut === 'Shift+Enter'
          ? 'Force end'
          : /^[0-6]$/.test(shortcut)
            ? `Lens ${shortcut}`
            : undefined;
    setReserved(other ? undefined : fixed);
    if (other) setConflict({ action, other, shortcut });
    else {
      setConflict(undefined);
      if (!fixed) update({ keymap: { ...settings.keymap, [action]: shortcut } });
    }
  }
  return {
    open: () => {
      if (!dialog.current?.open) dialog.current?.showModal();
    },
    view: (
      <dialog ref={dialog} class="empire-entry options" aria-label="Options" data-ui-id="options">
        <div class="pedia-heading">
          <h2>Options</h2>
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
        </div>
        <nav aria-label="Settings categories">
          {(Object.keys(settingChoices) as Tab[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => {
                setConflict(undefined);
                setReserved(undefined);
                setTab(name);
              }}
            >
              {name}
            </button>
          ))}
        </nav>
        <div class="option-fields">
          {(
            Object.entries(settingChoices[tab]) as [
              SettingKey,
              readonly (string | number | boolean)[],
            ][]
          )
            .filter(([name]) => hasAmbience || (name !== 'volAmbience' && name !== 'muteAmbience'))
            .map(([name, values]) => (
              <label key={name}>
                {strings['SETTING_' + key(name)]}
                {typeof values[0] === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(settings[name])}
                    onChange={(event) => update({ [name]: event.currentTarget.checked })}
                  />
                ) : (
                  <select
                    value={String(settings[name])}
                    onChange={(event) =>
                      update({
                        [name]: values.find((value) => String(value) === event.currentTarget.value),
                      })
                    }
                  >
                    {[...new Set(values)]
                      .sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : 0))
                      .map((value) => (
                        <option key={String(value)} value={String(value)}>
                          {name === 'animSpeed'
                            ? ['Normal (1x)', 'Fast (2x)', 'Fastest (3x)'][Number(value) - 1]
                            : String(value)}
                        </option>
                      ))}
                  </select>
                )}
              </label>
            ))}
          {tab === 'Guidance' &&
            Object.entries(notificationLabels).map(([name, label]) => {
              const kind = name as NotificationEntry['kind'];
              const levels =
                kind === 'routeStarted'
                  ? ['default', 'log', 'off']
                  : kind === 'warDeclaredOnYou'
                    ? ['default', 'popup', 'toast']
                    : ['default', 'popup', 'toast', 'log', 'off'];
              return (
                <label key={kind}>
                  {label}
                  <select
                    value={settings.notif[kind] ?? 'default'}
                    onChange={(event) =>
                      changeNotification(
                        kind,
                        event.currentTarget.value as NotificationLevel | 'default',
                      )
                    }
                  >
                    {levels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          {tab === 'Guidance' && (
            <button type="button" onClick={() => update({ lessonsSeen: [] })}>
              Reset lessons
            </button>
          )}
          {tab === 'Controls' &&
            (Object.keys(bindings) as Binding[]).map((action) => (
              <label key={action}>
                {bindingLabel(action)}
                <input
                  readOnly
                  value={binding(settings.keymap, action)}
                  onKeyDown={(event) => {
                    if (event.key === 'Tab' || event.key === 'Escape') return;
                    const shortcut = keyName(event);
                    if (!shortcut) return;
                    event.preventDefault();
                    rebind(action, shortcut);
                  }}
                />
              </label>
            ))}
        </div>
        {reserved && <p role="status">Already used by {reserved}.</p>}
        {conflict && (
          <p role="status">
            Already used by {bindingLabel(conflict.other)}.{' '}
            <button
              type="button"
              onClick={() => {
                update({
                  keymap: {
                    ...settings.keymap,
                    [conflict.action]: conflict.shortcut,
                    [conflict.other]: binding(settings.keymap, conflict.action),
                  },
                });
                setConflict(undefined);
              }}
            >
              Swap
            </button>
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            const baseline = defaults();
            setConflict(undefined);
            update(
              tab === 'Controls'
                ? { keymap: {} }
                : tab === 'Guidance'
                  ? { lessons: baseline.lessons, advisor: baseline.advisor, notif: {} }
                  : Object.fromEntries(
                      Object.keys(settingChoices[tab]).map((name) => [
                        name,
                        baseline[name as SettingKey],
                      ]),
                    ),
            );
          }}
        >
          Restore defaults
        </button>
      </dialog>
    ),
  };
}
