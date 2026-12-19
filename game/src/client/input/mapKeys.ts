import type { Dir } from '#core/types.ts';

const directions: Readonly<Record<string, Dir>> = {
  q: 2,
  e: 1,
  a: 3,
  d: 0,
  z: 4,
  c: 5,
  Numpad7: 2,
  Numpad9: 1,
  Numpad4: 3,
  Numpad6: 0,
  Numpad1: 4,
  Numpad3: 5,
};

export function cursorDirection(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return undefined;
  return directions[event.code] ?? directions[event.key.toLowerCase()];
}

export function cycleSelection<T>(
  items: readonly T[],
  current: T | undefined,
  step: 1 | -1,
  wrap = true,
) {
  if (!items.length) return undefined;
  const index = current === undefined ? -1 : items.indexOf(current);
  return items[
    index < 0
      ? step === 1
        ? 0
        : items.length - 1
      : wrap
        ? (index + step + items.length) % items.length
        : index + step
  ];
}
