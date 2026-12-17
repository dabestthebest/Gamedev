import type { SaveFile } from './codec.ts';
import { orderHallOfFame } from './hallOfFame.ts';
import type { HallOfFameRecord } from './hallOfFame.ts';

export interface SaveRecordMeta {
  id: string;
  kind: 'auto' | 'quick' | 'named';
  meta: Omit<SaveFile, 'state' | 'format' | 'buildId' | 'rulesetHash'> & {
    civType: string | null;
    leader: string | null;
    turn: number;
    seed: string;
    difficulty: string;
    mapSize: string;
    ended: boolean;
  };
}
export interface SaveRecord extends SaveRecordMeta {
  data: Blob;
}
export interface SaveStore {
  list(): Promise<SaveRecordMeta[]>;
  read(id: string): Promise<Uint8Array>;
  write(record: SaveRecord): Promise<void>;
  remove(id: string): Promise<void>;
}

const withoutData = ({ id, kind, meta }: SaveRecord): SaveRecordMeta => ({ id, kind, meta });
async function readRecord(record: SaveRecord | undefined) {
  if (!record) throw new Error('ERR_SAVE_NOT_FOUND');
  return new Uint8Array(await record.data.arrayBuffer());
}

export class MemorySaveStore implements SaveStore {
  readonly records = new Map<string, SaveRecord>();
  private readonly hall = new Map<string, HallOfFameRecord>();
  async listHallOfFame() {
    return structuredClone(orderHallOfFame([...this.hall.values()]));
  }
  async writeHallOfFame(record: HallOfFameRecord, keep: number) {
    this.hall.set(record.gameId, structuredClone(record));
    for (const { gameId } of orderHallOfFame([...this.hall.values()]).slice(keep))
      this.hall.delete(gameId);
  }
  async list() {
    return Array.from(this.records.values(), withoutData).map((entry) => structuredClone(entry));
  }
  read(id: string) {
    return readRecord(this.records.get(id));
  }
  async write(record: SaveRecord) {
    this.records.set(record.id, structuredClone(record));
  }
  async remove(id: string) {
    this.records.delete(id);
  }
}

export class IdbSaveStore implements SaveStore {
  private readonly db: IDBDatabase;
  constructor(db: IDBDatabase) {
    this.db = db;
  }
  static open() {
    return new Promise<IdbSaveStore>((resolve, reject) => {
      const request = indexedDB.open('game4x', 2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('saves'))
          request.result.createObjectStore('saves', { keyPath: 'id' });
        request.result.createObjectStore('hallOfFame', { keyPath: 'gameId' });
      };
      request.onsuccess = () => resolve(new IdbSaveStore(request.result));
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Save database unavailable'));
    });
  }
  private query<T>(
    mode: IDBTransactionMode,
    run: (store: IDBObjectStore) => IDBRequest<T>,
    name = 'saves',
  ) {
    return new Promise<T>((resolve, reject) => {
      const tx = this.db.transaction(name, mode);
      const request = run(tx.objectStore(name));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error('Save transaction aborted'));
    });
  }
  async list() {
    return (await this.query<SaveRecord[]>('readonly', (store) => store.getAll())).map(withoutData);
  }
  async read(id: string) {
    return readRecord(
      await this.query<SaveRecord | undefined>('readonly', (store) => store.get(id)),
    );
  }
  async write(record: SaveRecord) {
    await this.query('readwrite', (store) => store.put(record));
  }
  async remove(id: string) {
    await this.query('readwrite', (store) => store.delete(id));
  }
  async listHallOfFame() {
    return orderHallOfFame(
      await this.query<HallOfFameRecord[]>('readonly', (store) => store.getAll(), 'hallOfFame'),
    );
  }
  async writeHallOfFame(record: HallOfFameRecord, keep: number) {
    await this.query<HallOfFameRecord[]>(
      'readwrite',
      (store) => {
        store.put(record);
        const request = store.getAll();
        request.onsuccess = () => {
          for (const { gameId } of orderHallOfFame(request.result).slice(keep))
            store.delete(gameId);
        };
        return request;
      },
      'hallOfFame',
    );
  }
}
