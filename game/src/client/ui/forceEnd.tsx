import { useEffect, useRef } from 'preact/hooks';

const order = [
  'chooseResearch',
  'chooseProduction',
  'pantheon',
  'foundReligion',
  'proposal',
  'unitsNeedOrders',
] as const;
const labels = {
  chooseResearch: 'Choose research',
  chooseProduction: 'Choose production',
  pantheon: 'Choose a pantheon',
  foundReligion: 'Found a religion',
  proposal: 'Answer a proposal',
  unitsNeedOrders: 'Units need orders',
};

export function softBlockerLabels(
  blockers: readonly { kind: string; hard: boolean }[],
  proposal?: string,
) {
  return order.flatMap((kind) => {
    const count = blockers.filter((entry) => !entry.hard && entry.kind === kind).length;
    if (!count) return [];
    const label = kind === 'proposal' && proposal ? `Answer ${proposal}` : labels[kind];
    return [count > 1 ? `${label} (${count})` : label];
  });
}

export function ForceEnd({
  labels,
  close,
  confirm,
}: {
  labels: readonly string[];
  close(): void;
  confirm(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      id="force-end-confirmation"
      class="policy-dialog"
      aria-labelledby="force-end-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <h2 id="force-end-title">End the turn?</h2>
      <ul>
        {labels.map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
      <button type="button" onClick={close}>
        Cancel
      </button>{' '}
      <button type="button" onClick={confirm}>
        End turn anyway
      </button>
    </dialog>
  );
}
