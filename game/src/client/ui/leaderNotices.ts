import { strings } from '#client/state/strings.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { relationship } from '#rules/api.ts';
import type { GameEvent, GameState } from '#rules/api.ts';
import { empireName, leaderAgenda } from './empireContent.ts';

export type LeaderNotice = {
  key: string;
  speaker: number;
  text: string;
  agenda: ReturnType<typeof leaderAgenda> | undefined;
  casusBelli: string | undefined;
};

export function leaderNotices(
  events: readonly GameEvent[],
  state: Readonly<GameState>,
  human: number,
  rules: Ruleset,
) {
  return events.flatMap((event): LeaderNotice[] => {
    if (!event.seenBy.includes(human)) return [];
    function notice(
      speaker: number,
      kind: 'FIRST_CONTACT' | 'WAR_DECLARED' | 'DENOUNCED' | 'TROOPS_MASSING' | 'PROMISE_BROKEN',
      fallback: string,
      casusBelli?: string,
    ): LeaderNotice[] {
      const seat = state.civs[speaker];
      if (speaker === human || seat?.kind !== 'major' || seat.isHuman) return [];
      const text = seat.leader
        ? strings[`LEADER_MSG_${seat.leader.slice('ldr.'.length).toUpperCase()}_${kind}`]
        : undefined;
      return [
        {
          key: `${event.seq}:${speaker}`,
          speaker,
          text: text ?? fallback,
          agenda: kind === 'FIRST_CONTACT' && seat.leader ? leaderAgenda(seat.leader) : undefined,
          casusBelli: text ? casusBelli : undefined,
        },
      ];
    }
    switch (event.type) {
      case 'CivsMet':
        return event.a === human
          ? notice(event.b, 'FIRST_CONTACT', 'First contact.')
          : event.b === human
            ? notice(event.a, 'FIRST_CONTACT', 'First contact.')
            : [];
      case 'WarDeclared':
        if (event.target === human)
          return notice(
            event.aggressor,
            'WAR_DECLARED',
            `Declared war on you: ${empireName(event.casusBelli)}.`,
            empireName(event.casusBelli),
          );
        if (event.aggressor === human)
          return [...event.joined]
            .sort((a, b) => a - b)
            .flatMap((seat) =>
              relationship(state, rules, human, seat)?.label === 'war'
                ? notice(
                    seat,
                    'WAR_DECLARED',
                    'Joined the war against you through a defensive pact.',
                  )
                : [],
            );
        return [];
      case 'Denounced':
        return event.target === human ? notice(event.by, 'DENOUNCED', 'Denounced you.') : [];
      case 'TroopsMassing':
        return event.target === human
          ? notice(event.by, 'TROOPS_MASSING', 'Troops are massing near your border.')
          : [];
      case 'PromiseBroken':
        return event.by === human
          ? notice(
              event.to,
              'PROMISE_BROKEN',
              `You broke your promise: ${empireName(event.promise)}.`,
            )
          : [];
      default:
        return [];
    }
  });
}
