import { useLayoutEffect, useState } from 'preact/hooks';

export const SETTINGS_KEY = 'game4x.settings.v1';
const volume = Array.from({ length: 21 }, (_, i) => i * 5);
export const settingChoices = {
  Gameplay: {
    animSpeed: [1, 2, 3],
    quickMovement: [false, true],
    quickCombat: [false, true],
    aiMovesShown: ['All visible', 'Combat only', 'None'],
    autoCycleUnits: [false, true],
    edgeScroll: [false, true],
    confirmForceEnd: [true, false],
    confirmDistrictPlacement: [true, false],
    confirmPolicy: [true, false],
    autosaveInterval: [1, 2, 5],
    autosaveKeep: [10, 3, 5, 20],
  },
  Guidance: { lessons: [true, false], advisor: ['All', 'Important', 'Off'] },
  Display: {
    uiScale: [100, 75, 85, 115, 130, 150],
    textSize: ['Normal', 'Large', 'Largest'],
    colourBlind: ['Off', 'Deuteranopia', 'Protanopia', 'Tritanopia'],
    ownerEmblems: ['Auto', 'On', 'Off'],
    highContrast: [false, true],
    reduceMotion: [false, true],
    tooltipDelayMs: [300, 0, 100, 200, 400, 500, 600, 700, 800, 900, 1000],
    yieldIcons: [false, true],
    resourceIcons: [true, false],
    grid: [false, true],
  },
  Audio: {
    volMaster: [80, ...volume],
    volMusic: [60, ...volume],
    volSfx: [80, ...volume],
    volUi: [70, ...volume],
    volAmbience: [60, ...volume],
    muteMaster: [false, true],
    muteMusic: [false, true],
    muteSfx: [false, true],
    muteUi: [false, true],
    muteAmbience: [false, true],
    muteWhenHidden: [true, false],
  },
  Controls: {},
} as const;
const fields = {
  ...settingChoices.Gameplay,
  ...settingChoices.Guidance,
  ...settingChoices.Display,
  ...settingChoices.Audio,
};
export type SettingKey = keyof typeof fields;
export type Settings = { -readonly [K in SettingKey]: (typeof fields)[K][number] } & {
  lessonsSeen: string[];
  advisorMuted: string[];
  keymap: Record<string, string>;
  notif: Partial<Record<string, 'popup' | 'toast' | 'log' | 'off'>>;
};

export function defaults(): Settings {
  return {
    ...(Object.fromEntries(Object.entries(fields).map(([key, values]) => [key, values[0]])) as Omit<
      Settings,
      'lessonsSeen' | 'advisorMuted' | 'keymap' | 'notif'
    >),
    reduceMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    lessonsSeen: [],
    advisorMuted: [],
    keymap: {},
    notif: {},
  };
}

const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export function readSettings(storage: Pick<Storage, 'getItem'>): Settings {
  const fallback = defaults();
  try {
    const raw: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    if (!object(raw)) return fallback;
    for (const [key, values] of Object.entries(fields)) {
      if (Object.hasOwn(raw, key) && !(values as readonly unknown[]).includes(raw[key]))
        return fallback;
    }
    for (const key of ['lessonsSeen', 'advisorMuted']) {
      const ids = raw[key];
      if (ids !== undefined && (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')))
        return fallback;
    }
    if (
      raw.keymap !== undefined &&
      (!object(raw.keymap) || Object.values(raw.keymap).some((key) => typeof key !== 'string'))
    )
      return fallback;
    if (
      raw.notif !== undefined &&
      (!object(raw.notif) ||
        Object.values(raw.notif).some(
          (level) => !['popup', 'toast', 'log', 'off'].includes(String(level)),
        ))
    )
      return fallback;
    return Object.fromEntries(
      Object.keys(fallback).map((key) => [key, raw[key] ?? fallback[key as keyof Settings]]),
    ) as Settings;
  } catch {
    return fallback;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState(() => {
    try {
      return readSettings(localStorage);
    } catch {
      return defaults();
    }
  });
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.colourBlind = settings.colourBlind.toLowerCase();
    root.dataset.highContrast = String(settings.highContrast);
    root.dataset.reduceMotion = String(settings.reduceMotion);
    root.dataset.ownerEmblems = String(
      settings.ownerEmblems === 'On' ||
        (settings.ownerEmblems === 'Auto' && settings.colourBlind !== 'Off'),
    );
    root.style.fontSize =
      ({ Normal: 14, Large: 16, Largest: 18 }[settings.textSize] * settings.uiScale) / 100 + 'px';
    root.dataset.tooltipDelay = String(settings.tooltipDelayMs);
  }, [settings]);
  function update(patch: Partial<Settings>) {
    setSettings((current) => {
      const next = { ...current, ...patch };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
      } catch {
        /* Session-only. */
      }
      return next;
    });
  }
  return { settings, update };
}
