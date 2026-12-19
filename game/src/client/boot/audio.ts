import { useEffect, useRef, useState } from 'preact/hooks';
import { NullAudioEngine, WebAudioEngine } from '#client/audio/index.ts';
import type { Bus, SoundId } from '#client/audio/index.ts';
import type { Settings } from '#client/state/settings.ts';
import { tileCenter } from '#client/render/geometry.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { createController } from '#host/controller.ts';
import { atWar, civEra } from '#rules/api.ts';
import type { createContext } from '#rules/api.ts';

const settingsKeys = {
  master: ['volMaster', 'muteMaster'],
  music: ['volMusic', 'muteMusic'],
  sfx: ['volSfx', 'muteSfx'],
  ui: ['volUi', 'muteUi'],
  ambience: ['volAmbience', 'muteAmbience'],
} as const;
const inputPriority: Partial<Record<SoundId, number>> = {
  'ui.click': 0,
  'ui.open': 1,
  'ui.close': 1,
  'ui.confirm': 3,
  'ui.end_turn': 3,
  'ui.error': 4,
};

export function useGameAudio(
  root: HTMLElement,
  game: ReturnType<typeof createController>,
  settings: Settings,
  context: ReturnType<typeof createContext<Ruleset>>,
  menu: boolean,
) {
  const current = useRef(game);
  current.current = game;
  const svg = useRef<SVGSVGElement | null>(null);
  const [audio] = useState(() => {
    const disabled = new URLSearchParams(location.search).get('noaudio') === '1';
    const Engine =
      disabled || typeof AudioContext !== 'function' ? NullAudioEngine : WebAudioEngine;
    return new Engine({
      rules: context.rules,
      human: () => current.current.human,
      state: () => current.current.state,
      era: (civ) => civEra(current.current.state, context, civ),
      width: () => svg.current?.getBoundingClientRect().width ?? 0,
    });
  });
  const input = useRef<SoundId | null>(null);
  const pending = useRef<number | undefined>(undefined);
  function playInput(id: SoundId) {
    if (input.current && (inputPriority[input.current] ?? 2) >= (inputPriority[id] ?? 2)) return;
    input.current = id;
    if (pending.current !== undefined) return;
    pending.current = requestAnimationFrame(() => {
      if (input.current) audio.play(input.current);
      input.current = null;
      pending.current = undefined;
    });
  }
  useEffect(() => {
    const listeners = new AbortController();
    const opts = { capture: true, signal: listeners.signal };
    const gesture = (event: Event) => {
      if (
        (event instanceof KeyboardEvent && event.key === 'Escape') ||
        (navigator.userActivation && !navigator.userActivation.isActive)
      )
        return;
      document.removeEventListener('pointerdown', gesture, true);
      document.removeEventListener('pointerup', gesture, true);
      document.removeEventListener('keydown', gesture, true);
      audio.resume();
    };
    document.addEventListener('pointerdown', gesture, opts);
    document.addEventListener('pointerup', gesture, opts);
    document.addEventListener('keydown', gesture, opts);
    const trackedDialogs = 'dialog[open]:not([data-audio-transition="manual"])';
    let openDialogs = new Set(root.querySelectorAll(trackedDialogs));
    const dialogs = new MutationObserver(() => {
      const next = new Set(root.querySelectorAll(trackedDialogs));
      if ([...next].some((dialog) => !openDialogs.has(dialog))) playInput('ui.open');
      else if ([...openDialogs].some((dialog) => !next.has(dialog))) playInput('ui.close');
      openDialogs = next;
    });
    dialogs.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    root.addEventListener(
      'pointerdown',
      (event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button:disabled,[aria-disabled=true]')
        )
          playInput('ui.error');
      },
      opts,
    );
    root.addEventListener(
      'change',
      (event) => {
        if (event.target instanceof HTMLInputElement && event.target.type === 'checkbox')
          playInput('ui.toggle');
      },
      opts,
    );
    root.addEventListener(
      'click',
      (event) => {
        if (!(event.target instanceof Element)) return;
        const target = event.target.closest(
          'button,summary,[role=button],[role=menuitem],[role=tab]',
        );
        if (!target) return;
        const explicit = target.getAttribute('data-audio') as SoundId | null;
        if (explicit) return playInput(explicit);
        if (target.matches('summary'))
          return playInput(target.parentElement?.hasAttribute('open') ? 'ui.close' : 'ui.open');
        if (target.matches('[role=tab],nav button[aria-pressed]')) return playInput('ui.tab');
        if (target.matches('button[aria-pressed]')) return playInput('ui.toggle');
        if (!target.matches('[aria-haspopup=dialog]')) playInput('ui.click');
      },
      opts,
    );
    return () => {
      listeners.abort();
      dialogs.disconnect();
      if (pending.current !== undefined) cancelAnimationFrame(pending.current);
      audio.dispose();
    };
  }, [audio, root]);

  useEffect(() => {
    for (const bus of Object.keys(settingsKeys) as Bus[]) {
      const [volume, mute] = settingsKeys[bus];
      audio.setVolume(bus, settings[volume]);
      audio.setMuted(bus, settings[mute]);
    }
    audio.setMuteWhenHidden(settings.muteWhenHidden);
  }, [audio, settings]);

  const { state, human } = game;
  const ended =
    state.meta.phase === 'ended'
      ? (state.log.entries.findLast((event) => event.type === 'GameEnded') ?? null)
      : null;
  const era = civEra(state, context, human);
  const war = state.civs.some(
    (civ) => civ.id !== human && civ.kind === 'major' && civ.alive && atWar(state, human, civ.id),
  );
  useEffect(() => {
    audio.setMusicContext({ screen: menu ? 'menu' : 'game', era, atWar: war, ended });
  }, [audio, menu, era, war, ended]);
  useEffect(() => {
    audio.attachTileLocator((tile) => {
      const board = svg.current;
      const matrix = board?.getScreenCTM();
      if (!board || !matrix) return { x: 0, y: 0, inViewport: false };
      const { x, y } = tileCenter(tile, current.current.state.map.width);
      const bounds = board.getBoundingClientRect();
      const point = new DOMPoint(x, y).matrixTransform(matrix);
      const screenX = point.x - bounds.left,
        screenY = point.y - bounds.top;
      return {
        x: screenX,
        y: screenY,
        inViewport:
          screenX >= 0 && screenX <= bounds.width && screenY >= 0 && screenY <= bounds.height,
      };
    });
  }, [audio]);
  return { audio, svg, playInput };
}
