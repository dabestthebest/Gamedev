import type { Command, GameState } from '#rules/api.ts';

export function cityChoices(legal: readonly Command[], city: number) {
  return legal
    .filter(
      (command) =>
        (command.type === 'SetQueue' || command.type === 'PurchaseItem') && command.city === city,
    )
    .filter((command) => command.type === 'SetQueue' || command.type === 'PurchaseItem');
}

export function contentLabel(id: string) {
  return id
    .slice(id.indexOf('.') + 1)
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function queueLabel(item: GameState['cities'][number]['queue'][number]) {
  if (item.kind === 'repair')
    return `Repair ${item.building === null ? 'district' : contentLabel(item.building)} (tile ${item.tile})`;
  if (item.kind === 'district' || item.kind === 'wonder')
    return `${contentLabel(item.id)} (tile ${item.tile})`;
  return contentLabel(item.id);
}

export const researchChoices = (legal: readonly Command[]) =>
  legal.filter(
    (command): command is Extract<Command, { type: 'SetResearch' }> =>
      command.type === 'SetResearch',
  );
