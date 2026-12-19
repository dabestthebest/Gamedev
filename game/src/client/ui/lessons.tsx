/** @jsxImportSource preact */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { Ruleset } from '#data/ruleset.ts';
import { pediaText } from '#client/state/pediaText.ts';
import { strings } from '#client/state/strings.ts';

export function nextLesson(
  queue: readonly string[],
  modal: 'capture' | 'other' | null,
  played: boolean,
) {
  if (played || modal === 'other') return undefined;
  return modal === 'capture'
    ? queue.find((id) => id === 'capture')
    : queue.find((id) => id !== 'capture');
}

export function useLessons({
  root,
  game,
  turn,
  player,
  capturePending,
  enabled,
  seen,
  markSeen,
  openPedia,
  rules,
}: {
  root: RefObject<HTMLElement | null>;
  game: object;
  turn: number;
  player: boolean;
  capturePending: boolean;
  enabled: boolean;
  seen: readonly string[];
  markSeen(id: string): void;
  openPedia(id: string): void;
  rules: Ruleset;
}) {
  const [queue, setQueue] = useState<string[]>([]);
  const [activeLesson, setActive] = useState<{ game: object; id: string; turn: number }>();
  const active = activeLesson?.game === game ? activeLesson : undefined;
  const shown = useRef<number | undefined>(undefined);
  const [modal, setModal] = useState<'capture' | 'other' | null>(null);
  useLayoutEffect(() => {
    setQueue([]);
    setActive(undefined);
    shown.current = undefined;
  }, [game]);
  useLayoutEffect(() => {
    const node = root.current;
    if (!node) return;
    const inspect = () => {
      const dialogs = node.querySelectorAll('dialog[open]');
      setModal(
        dialogs.length === 0
          ? null
          : dialogs.length === 1 && dialogs[0]?.getAttribute('data-ui-id') === 'captureChoice'
            ? 'capture'
            : 'other',
      );
    };
    const observer = new MutationObserver(inspect);
    observer.observe(node, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    inspect();
    return () => observer.disconnect();
  }, [root]);
  useEffect(() => {
    if (!enabled) {
      setQueue([]);
      setActive(undefined);
      return;
    }
    if (!player) return;
    if (active && active.turn === turn && (active.id !== 'capture' || modal === 'capture')) return;
    if (active) setActive(undefined);
    const id = nextLesson(
      queue.filter((id) => !seen.includes(id)),
      capturePending && modal === null ? 'other' : modal,
      shown.current === turn,
    );
    if (!id) return;
    shown.current = turn;
    setQueue((pending) => pending.filter((entry) => entry !== id));
    setActive({ game, id, turn });
    if (id !== 'start') markSeen(id);
  }, [enabled, player, active, game, turn, modal, capturePending, queue, seen]);
  const id =
    player &&
    enabled &&
    active?.turn === turn &&
    ((modal === null && active.id !== 'capture') ||
      (modal === 'capture' && active.id === 'capture'))
      ? active.id
      : undefined;
  const prefix = id ? 'LESSON_' + id.toUpperCase() : '';
  const highlight = id ? (strings[prefix + '_HIGHLIGHT']?.split(' ') ?? []) : [];
  useLayoutEffect(() => {
    const node = root.current;
    if (!node || !id) return;
    const style = document.createElement('style');
    style.textContent =
      highlight.map((key) => `[data-ui-id="${CSS.escape(key)}"]`).join(',') +
      '{outline:2px solid var(--active);outline-offset:2px;animation:lesson-pulse 1.5s infinite}';
    node.append(style);
    return () => style.remove();
  }, [id, root]);
  const close = () => {
    if (id === 'start') markSeen(id);
    setActive(undefined);
  };
  const view = id && (
    <section class="lesson-card" data-ui-id="lessonCard" aria-label={strings[prefix + '_TITLE']}>
      <h2>{strings[prefix + '_TITLE']}</h2>
      {queue.length > 0 && (
        <span class="lesson-count" aria-label={`${queue.length} queued lessons`}>
          {queue.length}
        </span>
      )}
      <ol>
        {[1, 2, 3].flatMap((step) => {
          const text = strings[prefix + '_STEP_' + step];
          return text ? [<li key={step}>{pediaText(rules, text)}</li>] : [];
        })}
      </ol>
      <button
        type="button"
        onClick={() => {
          close();
          openPedia(strings[prefix + '_PEDIA']!);
        }}
      >
        Open in Civilopedia
      </button>{' '}
      <button type="button" onClick={close}>
        {strings.UI_LESSON_GOT_IT}
      </button>
    </section>
  );
  return {
    enqueue(ids: readonly string[]) {
      if (!enabled || !ids.length) return;
      setQueue((pending) => {
        const next = [
          ...new Set([
            ...pending,
            ...ids.filter((entry) => entry !== active?.id && !seen.includes(entry)),
          ]),
        ];
        return next.length === pending.length ? pending : next;
      });
    },
    view: id !== 'capture' ? view : null,
    capture: id === 'capture' ? view : null,
  };
}
