import {
  agendaStance,
  allianceLevel,
  attitude,
  relationship,
  treaties,
  warScore,
} from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { agendaReason, empireName, leaderAgenda } from './empireContent.ts';
import { LeaderPersonality } from './leaderPersonality.tsx';
import { formatNum, Num } from './num.tsx';

export function relationLabel(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: number,
  other: number,
) {
  const status = relationship(state, rules, civ, other);
  if (!status) return 'Unknown';
  const flags: string[] = [];
  const records = treaties(state, civ, other);
  if (status.label === 'war') flags.push('War');
  if (records.friendship) flags.push('Friendship');
  if (records.defensivePact) flags.push('Defensive pact');
  if (records.alliance) flags.push('Alliance');
  if (status.denouncedBy.length) flags.push('Denunciation');
  return flags.join(', ') || 'Peace';
}

export function LeaderMedallion({ seat, name }: { seat: GameState['civs'][number]; name: string }) {
  return (
    <>
      <span aria-hidden="true">◉</span> {name}
      {seat.civType && name !== empireName(seat.civType) && <> ({empireName(seat.civType)})</>}
    </>
  );
}

export function RelationDetails({
  state,
  rules,
  civ,
  other,
  detailed = false,
}: {
  state: Readonly<GameState>;
  rules: Ruleset;
  civ: number;
  other: number;
  detailed?: boolean;
}) {
  const relation = relationship(state, rules, civ, other);
  if (!relation) return null;
  const incoming = state.diplomacy.views[`${other}>${civ}`];
  const outgoing = state.diplomacy.views[`${civ}>${other}`];
  const opinion = attitude(state, rules, other, civ);
  const seat = state.civs[other];
  const agenda = detailed && seat?.leader ? leaderAgenda(seat.leader) : undefined;
  const stance =
    agenda?.name && seat?.kind === 'major' && !seat.isHuman
      ? agendaStance(state, { rules }, other, civ).stance
      : undefined;
  const alliance = allianceLevel(state, rules, civ, other);
  const records = treaties(state, civ, other);
  const deals = Object.values(state.diplomacy.deals).filter(
    ({ a, b }) => (a === civ && b === other) || (a === other && b === civ),
  );
  const turn = state.meta.turn;
  const untrustworthy = (incoming?.untrustworthyUntil ?? turn) - turn;
  const lastWar = detailed
    ? state.log.entries.findLast(
        (event) =>
          event.type === 'WarDeclared' &&
          event.aggressor === other &&
          event.seenBy.includes(civ) &&
          event.reason !== null,
      )
    : undefined;
  return (
    <>
      <p>Status: {relationLabel(state, rules, civ, other)}</p>
      {opinion && (
        <p>
          Attitude: {opinion.band} ({opinion.total})
        </p>
      )}
      {agenda?.name && (
        <p>
          <strong>{agenda.name}</strong>: {agenda.description}
        </p>
      )}
      {stance && <p>Agenda stance: {stance}</p>}
      {detailed && seat?.leader && <LeaderPersonality rules={rules} leader={seat.leader} />}
      <p>
        Grievances: you hold <Num value={outgoing?.grievances ?? 0} unit="T10" />; they hold{' '}
        <Num value={incoming?.grievances ?? 0} unit="T10" />
      </p>
      {untrustworthy > 0 && <p>⚠ Untrustworthy: {untrustworthy} turns</p>}
      {relation.peaceTreatyTurns > 0 && <p>Peace treaty: {relation.peaceTreatyTurns} turns</p>}
      {relation.label === 'war' && <p>War score: {warScore(state, rules, civ, other)}</p>}
      {Object.entries(records).map(([kind, record]) => {
        if (!record || typeof record === 'number') return null;
        const end = 'until' in record ? record.until : record.endsTurn;
        return (
          <p key={kind}>
            {kind === 'defensivePact' ? 'Defensive pact' : empireName(kind)}
            {end === null ? ' (ongoing)' : `: ${Math.max(0, end - turn)} turns left`}
          </p>
        );
      })}
      {deals.map(({ id, origin, end }) => (
        <p key={id}>
          {empireName(origin)} deal: {Math.max(0, end - turn)} turns left
        </p>
      ))}
      {alliance &&
        (alliance.next === null ? (
          <p>Alliance level 3 (maximum)</p>
        ) : (
          <p>
            Alliance level {alliance.level}: {formatNum('T10', alliance.points)} /{' '}
            {formatNum('T10', alliance.next)} points, +<Num value={alliance.perTurn} /> per turn
            {alliance.turnsToNext === null
              ? ''
              : `; level ${alliance.level + 1} in ${alliance.turnsToNext} turns`}
          </p>
        ))}
      {detailed && opinion && (
        <ul aria-label="Attitude modifiers">
          {opinion.lines.map(({ key, shown, reason, params }) => (
            <li key={key}>
              {reason ? agendaReason(reason, params) : empireName(key)}: {shown > 0 ? '+' : ''}
              {shown}
              {incoming?.modifiers
                .filter((entry) => entry.key === key)
                .map(({ since, expires, decayPerTurn }, index) => (
                  <small key={`${since}:${index}`}>
                    {decayPerTurn
                      ? ` → 0 by ${formatNum('T10', Math.abs(decayPerTurn))} per turn`
                      : ''}
                    {expires === null ? '' : ` (${Math.max(0, expires - turn)} turns left)`}
                  </small>
                ))}
            </li>
          ))}
        </ul>
      )}
      {detailed &&
        [incoming, outgoing].map((view, direction) =>
          view?.promises
            .filter(({ state }) => state === 'active')
            .map(({ kind, until }) => (
              <p key={`${direction}:${kind}`}>
                {direction === 0 ? 'Their promise' : 'Your promise'}: {empireName(kind)} (
                {Math.max(0, until - turn)} turns left)
              </p>
            )),
        )}
      {lastWar?.type === 'WarDeclared' && lastWar.reason && (
        <p>Last stated war reason: {empireName(lastWar.reason)}</p>
      )}
    </>
  );
}
