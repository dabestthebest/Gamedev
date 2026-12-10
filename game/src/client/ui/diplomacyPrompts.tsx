import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { relationship, warPreview } from '#rules/api.ts';
import type { Command, GameEvent, GameState } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { diplomacyReason } from './dealEditor.tsx';
import { LeaderMedallion } from './diplomacyRelations.tsx';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';

function Prompt({
  title,
  children,
  close,
}: {
  title: string;
  children: ComponentChildren;
  close(): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    const trigger = document.activeElement;
    panel?.showModal();
    return () => {
      panel?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      class="policy-dialog"
      aria-labelledby="diplomacy-prompt-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="diplomacy-prompt-title">{title}</h2>
      {children}
    </dialog>
  );
}

export type ConfirmDiplomacy = Extract<Command, { type: 'DeclareWar' | 'Denounce' }>;
type Context = Parameters<typeof warPreview>[1];

export function DiplomacyConfirmation({
  state,
  ctx,
  command,
  name,
  validate,
  close,
  confirm,
}: {
  state: Readonly<GameState>;
  ctx: Context;
  command: ConfirmDiplomacy;
  name(id: number): string;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  close(): void;
  confirm(command: ConfirmDiplomacy): void;
}) {
  const { civ, target } = command;
  const war = command.type === 'DeclareWar';
  const preview = war ? warPreview(state, ctx, command) : undefined;
  const details = preview?.ok ? preview.consequences : undefined;
  const deals = Object.values(state.diplomacy.deals).filter(
    ({ a, b, origin }) =>
      origin !== 'peace' && ((a === civ && b === target) || (b === civ && a === target)),
  );
  const dip = ctx.rules.constants.DIP!;
  return (
    <Prompt
      title={war ? `Declare war on ${name(target)}?` : `Denounce ${name(target)}?`}
      close={close}
    >
      {preview && !preview.ok && <p>{diplomacyReason(preview.reason)}</p>}
      {!war && (
        <>
          <p>
            {name(target)} gains <Num value={dip.G_DENOUNCE!} unit="T10" /> grievances against you
            and their attitude worsens.
          </p>
          <p>Denunciation lasts {dip.DENOUNCE_TURNS} turns and blocks most new agreements.</p>
          <p>
            Existing non-peace deals ended: {deals.length}. Open borders from those deals end too.
          </p>
        </>
      )}
      {details && (
        <>
          <p>
            Casus belli: {empireName(details.casusBelli)}
            {details.repeat ? ' (repeat war)' : ''}
          </p>
          <ul aria-label="Diplomatic effects">
            {details.consequences
              .filter(({ grievances, attitude }) => grievances || attitude)
              .map(({ civ, grievances, attitude }) => (
                <li key={civ}>
                  {name(civ)}: grievances {grievances > 0 ? '+' : ''}
                  <Num value={grievances} unit="T10" />; attitude {attitude > 0 ? '+' : ''}
                  {attitude}
                </li>
              ))}
          </ul>
          {details.promises.map(({ asker, promise }) => (
            <p key={asker}>
              This breaks your promise to {name(asker)}: {empireName(promise)}. Grievance +
              <Num value={dip.G_PROMISE_BROKEN!} unit="T10" />, attitude{' '}
              <Num value={Number(ctx.rules.records['attitude.broke_promise']?.value)} unit="T10" />{' '}
              “Broke a promise”.
            </p>
          ))}
          <p>Your units expelled: {details.expelled.length || 'none'}</p>
          <p>Deals ended: {details.deals.length || 'none'}</p>
          {details.deals.map(({ id, other, refund, brokeDeal }) => (
            <p key={id}>
              Deal with {name(other)}:{' '}
              {refund === 0 ? (
                'no refund'
              ) : (
                <>
                  {refund > 0 ? 'you refund' : 'you receive'}{' '}
                  <Num value={Math.abs(refund)} unit="T10" /> gold
                </>
              )}
              {brokeDeal ? '; Broke a deal' : ''}
            </p>
          ))}
          {details.untrustworthy.map(({ civ, until }) => (
            <p key={civ}>
              {name(civ)}: Untrustworthy until turn {until}
            </p>
          ))}
          <ul aria-label="War participants">
            <li>{name(civ)}: aggressor</li>
            <li>{name(target)}: defender</li>
            {details.participants.map(({ civ: seat, sides, staysOut }) => (
              <li key={seat}>
                {name(seat)}:{' '}
                {sides.length
                  ? sides
                      .map((side) =>
                        side === 'target' ? `joins ${name(target)}` : `joins ${name(civ)}`,
                      )
                      .join(', ')
                  : `stays out — ${staysOut === 'noDefensivePact' ? 'no defensive pact' : staysOut === 'noCityStateObligation' ? 'no city-state obligation' : diplomacyReason(staysOut ?? '')}`}
              </li>
            ))}
          </ul>
          <p>War weariness can reduce amenities in your cities.</p>
        </>
      )}
      <button type="button" onClick={close}>
        Cancel
      </button>{' '}
      <ActionButton action={command} validate={validate} dispatch={() => confirm(command)}>
        {war ? 'Declare war' : 'Denounce'}
      </ActionButton>
    </Prompt>
  );
}

export type LeaderNotice = { key: string; speaker: number; text: string };

export function leaderNotices(
  events: readonly GameEvent[],
  state: Readonly<GameState>,
  human: number,
  rules: Context['rules'],
) {
  return events.flatMap((event): LeaderNotice[] => {
    if (!event.seenBy.includes(human)) return [];
    function notice(speaker: number, text: string): LeaderNotice[] {
      const seat = state.civs[speaker];
      return speaker !== human && seat?.kind === 'major' && !seat.isHuman
        ? [{ key: `${event.seq}:${speaker}`, speaker, text }]
        : [];
    }
    switch (event.type) {
      case 'CivsMet':
        return event.a === human
          ? notice(event.b, 'First contact.')
          : event.b === human
            ? notice(event.a, 'First contact.')
            : [];
      case 'WarDeclared':
        if (event.target === human)
          return notice(event.aggressor, `Declared war on you: ${empireName(event.casusBelli)}.`);
        if (event.aggressor === human)
          return [...event.joined]
            .sort((a, b) => a - b)
            .flatMap((seat) =>
              relationship(state, rules, human, seat)?.label === 'war'
                ? notice(seat, 'Joined the war against you through a defensive pact.')
                : [],
            );
        return [];
      case 'Denounced':
        return event.target === human ? notice(event.by, 'Denounced you.') : [];
      case 'TroopsMassing':
        return event.target === human
          ? notice(event.by, 'Troops are massing near your border.')
          : [];
      case 'PromiseBroken':
        return event.by === human
          ? notice(event.to, `You broke your promise: ${empireName(event.promise)}.`)
          : [];
      default:
        return [];
    }
  });
}

export function LeaderMessage({
  notice,
  state,
  name,
  close,
  open,
}: {
  notice: LeaderNotice;
  state: Readonly<GameState>;
  name: string;
  close(): void;
  open(): void;
}) {
  return (
    <Prompt title="Leader message" close={close}>
      <p>
        <LeaderMedallion seat={state.civs[notice.speaker]!} name={name} />
      </p>
      <p>{notice.text}</p>
      <button type="button" onClick={close}>
        Dismiss
      </button>{' '}
      <button type="button" onClick={open}>
        Open diplomacy
      </button>
    </Prompt>
  );
}
