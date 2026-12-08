import type { EntityId } from './ids.ts';
import type { MetaState } from './types.ts';

export function allocateId(meta: Pick<MetaState, 'nextId'>): EntityId {
  if (
    !Number.isSafeInteger(meta.nextId) ||
    meta.nextId < 1 ||
    meta.nextId >= Number.MAX_SAFE_INTEGER
  ) {
    throw new RangeError('Entity ID space exhausted or invalid');
  }
  return meta.nextId++;
}
