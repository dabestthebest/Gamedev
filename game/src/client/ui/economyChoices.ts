import type { Command } from '#rules/api.ts';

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
