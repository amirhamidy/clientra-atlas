import { randomBytes } from 'node:crypto';
import type Redis from 'ioredis';
import type { Identity } from '@/shared/model';

export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
    public wait?: string,
  ) {
    super(message);
  }
}
export type Pair = { access: string; refresh: string };
export type Session = { org: Pair; staff?: Pair; view: Identity; expires: number };
export const random = () => randomBytes(32).toString('hex');
export const maxAge = 8 * 60 * 60;
export const cookie = process.env.NODE_ENV === 'production' ? '__Host-clientra' : 'clientra-dev';
const globalStore = globalThis as typeof globalThis & {
  clientra?: {
    memory: Map<string, Session>;
    pending: Map<string, Promise<Session>>;
    redis?: Promise<Redis>;
  };
};
const store = (globalStore.clientra ??= { memory: new Map(), pending: new Map() } as NonNullable<
  typeof globalStore.clientra
>);
async function database() {
  const url = process.env.REDIS_URL;
  if (!url) {
    if (process.env.NODE_ENV === 'production')
      throw new Failure(503, 'ذخیره‌ساز امن نشست پیکربندی نشده است.');
    return null;
  }
  return (store.redis ??= import('ioredis').then(({ default: Client }) => {
    const client = new Client(url, {
      maxRetriesPerRequest: 1,
      connectTimeout: 4000,
      autoResendUnfulfilledCommands: false,
    });
    client.on('error', () => {}); // Command failures are handled by the route; never log credentials.
    return client;
  }));
}
const key = (id: string) => `clientra:v2:${id}`;
export async function load(id: string): Promise<Session | undefined> {
  if (!/^[a-f0-9]{64}$/.test(id)) return;
  const db = await database();
  const s: Session | undefined = db ? JSON.parse((await db.get(key(id))) || 'null') : store.memory.get(id);
  if (s && s.expires > Date.now() && s.view.context.organization.slug === 'clientra-test')
    return structuredClone(s);
  store.memory.delete(id);
}
export async function remove(id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) return;
  const db = await database();
  if (db) await db.del(key(id));
  else store.memory.delete(id);
}
export async function create(s: Session) {
  const id = random(),
    db = await database();
  if (s.expires <= Date.now()) throw expired();
  if (db) await db.set(key(id), JSON.stringify(s), 'PX', Math.max(1, s.expires - Date.now()));
  else {
    for (const [k, v] of store.memory) if (v.expires <= Date.now()) store.memory.delete(k);
    if (store.memory.size >= 1000) throw new Failure(503, 'ظرفیت نشست محلی تکمیل شده است.');
    store.memory.set(id, structuredClone(s));
  }
  return id;
}
export const expired = () => new Failure(401, 'نشست پایان یافت. دوباره وارد شوید.');
// Only token rotation holds a lock. Reads and business requests stay concurrent.
async function rotate(
  id: string,
  layer: 'org' | 'staff',
  old: string,
  obtain: (s: Session) => Promise<Pair>,
) {
  const db = await database(),
    lock = key(id) + ':rotate',
    nonce = random();
  if (db) {
    const until = Date.now() + 24000;
    while (!(await db.set(lock, nonce, 'PX', 30000, 'NX'))) {
      if (Date.now() > until) throw new Failure(503, 'تمدید نشست در حال انجام است.');
      await new Promise((resolve) => setTimeout(resolve, 140));
    }
  }
  try {
    const s = await load(id);
    if (!s) throw expired();
    if (s[layer]?.access !== old) return s;
    try {
      s[layer] = await obtain(s);
    } catch (e) {
      if (e instanceof Failure && [400, 401, 403, 422].includes(e.status)) {
        await remove(id);
        throw expired();
      }
      throw e;
    }
    if (db) {
      const ok = await db.eval(
        `if redis.call('get',KEYS[1])~=ARGV[1] then return 0 end
        return redis.call('set',KEYS[2],ARGV[2],'XX','KEEPTTL')`,
        2,
        lock,
        key(id),
        nonce,
        JSON.stringify(s),
      );
      if (!ok) throw expired();
    } else if (store.memory.has(id)) store.memory.set(id, structuredClone(s));
    else throw expired();
    return s;
  } finally {
    if (db)
      await db.eval(
        "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end",
        1,
        lock,
        nonce,
      );
  }
}
export function renew(
  id: string,
  layer: 'org' | 'staff',
  old: string,
  obtain: (s: Session) => Promise<Pair>,
) {
  const k = id + layer;
  const pending = store.pending.get(k);
  if (pending) return pending;
  const task = rotate(id, layer, old, obtain).finally(() => store.pending.delete(k));
  store.pending.set(k, task);
  return task;
}
