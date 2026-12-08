import type { CivId } from '#rules/state/ids.ts';

export interface CommandBase {
  type: string;
  civ: CivId;
}
export type CommandOf<P> = { [K in keyof P]: CommandBase & { type: K } & P[K] }[keyof P];
