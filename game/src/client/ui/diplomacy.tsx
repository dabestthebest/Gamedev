import { useEffect, useRef, useState } from 'preact/hooks';
import { relationship, treaties } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { DealEditor, dealModeName, diplomacyReason } from './dealEditor.tsx';
import type { DealMode, DealRequest } from './dealEditor.tsx';
import { LeaderMedallion, RelationDetails, relationLabel } from './diplomacyRelations.tsx';
import { DiplomacyConfirmation } from './diplomacyPrompts.tsx';
import type { ConfirmDiplomacy } from './diplomacyPrompts.tsx';
import { empireName } from './empireContent.ts';

type EditorProps = Parameters<typeof DealEditor>[0];
type Props = Omit<EditorProps, 'request'> & {
  request?: DealRequest;
  leader?: number;
  reply: string;
  dispatch(command: Command): void;
  close(): void;
};

export function Diplomacy({ request, leader, reply, close, dispatch, ...props }: Props) {
  const { state, ctx, civ, leaderName, validate } = props;
  const rules = ctx.rules;
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState(request);
  const [selected, select] = useState(request?.other ?? leader);
  const [ask, setAsk] = useState(false);
  const [confirmation, setConfirmation] = useState<ConfirmDiplomacy>();
  const other = state.civs[selected ?? -1];
  const status = other && relationship(state, rules, civ, other.id);
  const modes: DealMode[] =
    status?.label === 'war' ? ['peace'] : ['trade', 'gift', 'jointWar', 'demand'];
  useEffect(() => {
    const panel = dialog.current;
    const trigger = document.activeElement;
    panel?.showModal();
    return () => {
      panel?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);
  const rivals = state.civs.filter(
    ({ id, alive, kind }) =>
      id !== civ && alive && kind === 'major' && relationship(state, rules, civ, id),
  );
  const action = (command: Command, label: string) => {
    const result = validate(command);
    return (
      <ActionButton
        key={label}
        action={command}
        validate={validate}
        unavailable={result.ok ? undefined : diplomacyReason(result.reason)}
        dispatch={(action) => {
          if (action.type === 'DeclareWar' || action.type === 'Denounce') setConfirmation(action);
          else dispatch(action);
        }}
      >
        {label}
      </ActionButton>
    );
  };
  return (
    <dialog
      ref={dialog}
      class="policy-dialog diplomacy-dialog"
      aria-labelledby="diplomacy-title"
      onCancel={(event) => {
        event.preventDefault();
        if (edit) setEdit(undefined);
        else if (selected !== undefined) {
          setAsk(false);
          select(undefined);
        } else close();
      }}
    >
      <header>
        <h2 id="diplomacy-title">Diplomacy</h2>
        <button type="button" onClick={close}>
          Close diplomacy
        </button>
      </header>
      {edit ? (
        <>
          <button type="button" onClick={() => setEdit(undefined)}>
            Back to leader
          </button>
          <DealEditor {...props} request={edit} />
        </>
      ) : status ? (
        <section>
          <button
            type="button"
            onClick={() => {
              setAsk(false);
              select(undefined);
            }}
          >
            Back to overview
          </button>
          <h3>
            <LeaderMedallion seat={other} name={leaderName(other.id)} />
          </h3>
          <RelationDetails state={state} rules={rules} civ={civ} other={other.id} detailed />
          {modes.map((mode) => (
            <button key={mode} type="button" onClick={() => setEdit({ mode, other: other.id })}>
              {dealModeName[mode]}
            </button>
          ))}
          {action({ type: 'Denounce', civ, target: other.id }, 'Denounce')}
          {action({ type: 'DeclareWar', civ, target: other.id }, 'Declare war')}
          {(['friendship', 'defensivePact', 'alliance'] as const).map((kind) =>
            action(
              { type: 'Propose', civ, to: other.id, terms: { kind } },
              kind === 'friendship'
                ? 'Declare friendship'
                : kind === 'defensivePact'
                  ? 'Defensive pact'
                  : 'Alliance',
            ),
          )}
          <button type="button" aria-expanded={ask} onClick={() => setAsk(!ask)}>
            Ask for a promise
          </button>
          {ask && (
            <div aria-label="Promise requests">
              {(['promise.no_settling', 'promise.stop_converting', 'promise.no_war'] as const).map(
                (promise) =>
                  action(
                    { type: 'Propose', civ, to: other.id, terms: { kind: 'promise', promise } },
                    empireName(promise),
                  ),
              )}
            </div>
          )}
          {(['friendship', 'defensivePact', 'alliance'] as const).map((kind) => {
            const records = treaties(state, civ, other.id);
            const record = records[kind];
            if (!record) return null;
            const noticeEnd = Math.max(
              state.meta.turn + rules.constants.DIP!.TREATY_NOTICE_TURNS!,
              Math.max(record.since, kind === 'friendship' ? (records.alliance?.since ?? 0) : 0) +
                rules.constants.DIP!.TREATY_MIN_TURNS!,
            );
            const end = ('until' in record ? record.until : record.endsTurn) ?? noticeEnd;
            return action(
              { type: 'CancelTreaty', civ, target: other.id, kind },
              `Cancel ${kind === 'defensivePact' ? 'defensive pact' : kind} (ends on turn ${end})`,
            );
          })}
        </section>
      ) : (
        <section aria-label="Met civilizations">
          {rivals.length === 0 && <p>No other major civilizations met.</p>}
          {rivals.map((seat) => (
            <article key={seat.id}>
              <button type="button" onClick={() => select(seat.id)}>
                <LeaderMedallion seat={seat} name={leaderName(seat.id)} />
              </button>
              <RelationDetails state={state} rules={rules} civ={civ} other={seat.id} />
            </article>
          ))}
          {rivals.length > 1 && (
            <table aria-label="Public relationship matrix">
              <thead>
                <tr>
                  <td />
                  {rivals.map(({ id }) => (
                    <th key={id} scope="col">
                      {leaderName(id)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rivals.map(({ id }) => (
                  <tr key={id}>
                    <th scope="row">{leaderName(id)}</th>
                    {rivals.map(({ id: other }) => (
                      <td key={other}>
                        {id === other ? '—' : relationLabel(state, rules, id, other)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
      {reply && <p aria-live="polite">{reply}</p>}
      {confirmation && (
        <DiplomacyConfirmation
          state={state}
          ctx={ctx}
          command={confirmation}
          name={leaderName}
          validate={validate}
          close={() => setConfirmation(undefined)}
          confirm={(command) => {
            setConfirmation(undefined);
            dispatch(command);
          }}
        />
      )}
    </dialog>
  );
}
