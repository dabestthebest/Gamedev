import { useEffect, useRef, useState } from 'preact/hooks';
import { relationship } from '#rules/api.ts';
import { DealEditor, dealModeName } from './dealEditor.tsx';
import type { DealMode, DealRequest } from './dealEditor.tsx';

type EditorProps = Parameters<typeof DealEditor>[0];
type Props = Omit<EditorProps, 'request'> & {
  request?: DealRequest;
  reply: string;
  close(): void;
};

export function Diplomacy({ request, reply, close, ...props }: Props) {
  const { state, ctx, civ, leaderName } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [edit, setEdit] = useState(request);
  const [selected, select] = useState(request?.other);
  const other = state.civs[selected ?? -1];
  const status = other && relationship(state, ctx.rules, civ, other.id);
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
      id !== civ && alive && kind === 'major' && relationship(state, ctx.rules, civ, id),
  );
  return (
    <dialog
      ref={dialog}
      class="policy-dialog diplomacy-dialog"
      aria-labelledby="diplomacy-title"
      onCancel={(event) => {
        event.preventDefault();
        if (edit) setEdit(undefined);
        else close();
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
          <button type="button" onClick={() => select(undefined)}>
            Back to overview
          </button>
          <h3>{leaderName(other.id)}</h3>
          <p>Status: {status.label}</p>
          {modes.map((mode) => (
            <button key={mode} type="button" onClick={() => setEdit({ mode, other: other.id })}>
              {dealModeName[mode]}
            </button>
          ))}
        </section>
      ) : (
        <section aria-label="Met civilizations">
          {rivals.length === 0 && <p>No other major civilizations met.</p>}
          {rivals.map(({ id }) => (
            <button key={id} type="button" onClick={() => select(id)}>
              {leaderName(id)}
            </button>
          ))}
        </section>
      )}
      {reply && <p aria-live="polite">{reply}</p>}
    </dialog>
  );
}
