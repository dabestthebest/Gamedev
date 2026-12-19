import { useEffect, useRef } from 'preact/hooks';
import type { Command, villageOfferPreview } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { contentLabel } from './economyChoices.ts';
import { ActionButton } from './actionButton.tsx';
import { ContentDetails } from './contentTooltip.tsx';
import { Num } from './num.tsx';

type Choice = Extract<Command, { type: 'ChooseVillageReward' }>;
type Preview = NonNullable<ReturnType<typeof villageOfferPreview>>;

const strings = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, string>>('../../../data/i18n/en/village-rewards.json', {
      eager: true,
      import: 'default',
    }),
  ),
) as Record<string, string>;

const rewardName = (reward: Choice['reward']) =>
  strings[reward.toUpperCase().replace('.', '_') + '_NAME'] ?? contentLabel(reward);

function amount(preview: Preview, cityName: (id: number) => string) {
  switch (preview.kind) {
    case 'gold':
    case 'faith':
    case 'culture':
    case 'science':
      return (
        <>
          +<Num value={preview.amount} unit="T10" /> {preview.kind}
        </>
      );
    case 'population':
      return (
        <>
          +<Num value={1} /> population in {cityName(preview.city)}
        </>
      );
    case 'xp':
      return (
        <>
          +<Num value={preview.amount} /> XP
        </>
      );
    case 'map':
      return (
        <>
          Reveal <Num value={preview.amount} /> unexplored tiles
        </>
      );
    case 'unit':
      return (
        <>
          +<Num value={1} /> {contentLabel(preview.type)}
        </>
      );
    case 'eureka':
      return (
        <>
          +<Num value={1} /> random eureka
        </>
      );
  }
}

interface Props {
  rules: Ruleset;
  validate: Parameters<typeof ActionButton>[0]['validate'];
  openSource(id: string): void;
  choices: { command: Choice; preview: Preview }[];
  excluded: Choice['reward'] | undefined;
  minimized: boolean;
  minimize(value: boolean): void;
  cityName(id: number): string;
  choose(command: Choice, message: string): void;
}

export function VillageReward({
  rules,
  validate,
  openSource,
  choices,
  excluded,
  minimized,
  minimize,
  cityName,
  choose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const jump = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (minimized) {
      dialog.current?.close();
      jump.current?.focus();
    } else if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }, [minimized]);

  function select(index: number) {
    const choice = choices[index];
    if (choice && validate(choice.command).ok)
      choose(choice.command, `Village reward chosen: ${rewardName(choice.command.reward)}.`);
  }

  return (
    <>
      <button ref={jump} class="action" type="button" onClick={() => minimize(false)}>
        Choose a tribal village reward
      </button>
      <dialog
        ref={dialog}
        class="village-dialog"
        data-ui-id="villageReward"
        aria-labelledby="village-reward-heading"
        onCancel={(event) => {
          event.preventDefault();
          minimize(true);
        }}
        onKeyDown={(event) => {
          if (!/^[123]$/.test(event.key) || Number(event.key) > choices.length) return;
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) select(Number(event.key) - 1);
        }}
      >
        <h2 id="village-reward-heading">Tribal village rewards</h2>
        <div class="village-cards">
          {choices.map(({ command, preview }, index) => (
            <ActionButton
              key={command.reward}
              className="action"
              action={command}
              validate={validate}
              hotkey={String(index + 1)}
              details={
                preview.kind === 'unit' ? (
                  <ContentDetails rules={rules} id={preview.type} />
                ) : undefined
              }
              openSource={preview.kind === 'unit' ? () => openSource(preview.type) : undefined}
              dispatch={() => select(index)}
            >
              {rewardName(command.reward)}
              <strong>{amount(preview, cityName)}</strong>
            </ActionButton>
          ))}
        </div>
        {excluded && <p>Excluded last reward: {rewardName(excluded)}.</p>}
      </dialog>
    </>
  );
}
