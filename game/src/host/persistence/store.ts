import type { SaveFile } from './codec.ts';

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
      const request = indexedDB.open('game4x', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('saves', { keyPath: 'id' });
      request.onsuccess = () => resolve(new IdbSaveStore(request.result));
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Save database unavailable'));
    });
  }
  private query<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
    return new Promise<T>((resolve, reject) => {
      const tx = this.db.transaction('saves', mode);
      const request = run(tx.objectStore('saves'));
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
}
