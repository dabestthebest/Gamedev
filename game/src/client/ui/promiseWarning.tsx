import { useEffect, useRef } from 'preact/hooks';
import type { Ruleset } from '#data/ruleset.ts';
import type { Command, promiseBreaks } from '#rules/api.ts';
import { ActionButton } from './actionButton.tsx';
import { empireName } from './empireContent.ts';
import { Num } from './num.tsx';

export function PromiseWarning({
  command,
  promises,
  rules,
  leaderName,
  validate,
  cancel,
  confirm,
}: {
  command: Command;
  promises: ReturnType<typeof promiseBreaks>;
  rules: Ruleset;
  leaderName(id: number): string;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  cancel(): void;
  confirm(): void;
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
      aria-labelledby="promise-warning-title"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
    >
      <h2 id="promise-warning-title">Break a promise?</h2>
      {promises.map(({ asker, promise }) => (
        <p key={asker}>
          This breaks your promise to {leaderName(asker)}: {empireName(promise)}. Grievance +
          <Num value={rules.constants.DIP!.G_PROMISE_BROKEN!} unit="T10" />, attitude{' '}
          <Num value={Number(rules.records['attitude.broke_promise']?.value)} unit="T10" /> “Broke a
          promise”.
        </p>
      ))}
      <button type="button" onClick={cancel}>
        Cancel
      </button>
      <ActionButton action={command} validate={validate} dispatch={confirm}>
        Break the promise
      </ActionButton>
    </dialog>
  );
}
