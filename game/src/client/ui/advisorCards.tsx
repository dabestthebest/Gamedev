import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { AdvisorWarning } from '#client/state/advisor.ts';
import type { Settings } from '#client/state/settings.ts';

const warningKey = ({ id, subject }: AdvisorWarning) => id + ':' + subject;

export function useAdvisorCards(
  game: object,
  gameId: string,
  turn: number,
  loadRevision: number,
  settings: Settings,
) {
  const seen = useRef(new Set<string>());
  const [cards, setCards] = useState<AdvisorWarning[]>([]);
  useLayoutEffect(() => {
    seen.current.clear();
    setCards([]);
  }, [game, gameId, turn, loadRevision]);
  const visible = ({ id, important }: AdvisorWarning) =>
    !settings.advisorMuted.includes(id) &&
    (settings.advisor === 'All' || (settings.advisor === 'Important' && important));
  return {
    cards: cards.filter(visible),
    deliver(warnings: AdvisorWarning[]) {
      const fresh = warnings.filter((warning) => {
        const key = warningKey(warning);
        if (!visible(warning) || seen.current.has(key)) return false;
        seen.current.add(key);
        return true;
      });
      if (fresh.length) setCards((previous) => [...previous, ...fresh]);
    },
    dismiss(warning: AdvisorWarning) {
      setCards((previous) => previous.filter((card) => card !== warning));
    },
  };
}

export function AdvisorCards({
  cards,
  dismiss,
  mute,
}: {
  cards: readonly AdvisorWarning[];
  dismiss(warning: AdvisorWarning): void;
  mute(id: string): void;
}) {
  const warning = cards[0];
  if (!warning) return null;
  return (
    <section class="advisor-card" aria-label="Advisor">
      <p aria-live="polite">{warning.text}</p>
      <button type="button" onClick={() => dismiss(warning)}>
        Dismiss advice
      </button>{' '}
      <button type="button" onClick={() => mute(warning.id)}>
        Don't remind me again
      </button>
    </section>
  );
}
