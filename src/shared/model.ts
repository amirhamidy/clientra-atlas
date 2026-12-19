import type { Models, Operation } from './contract';

export type Row = Record<string, unknown>;
export type Params = Record<string, string | number | boolean>;
export interface Envelope<T = unknown> {
  status: number;
  data: T;
}
export type Identity = {
  scope: string;
  remainingMs?: number;
  context: Models['PlatformContext'];
  employee?: { username: string; id?: number; name?: string };
  grants?: string[];
  blocked: Operation[];
};
export type Message = { op: Operation; id?: number; code?: string; params?: Params; body?: Row };
export function record(value: unknown): value is Row {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
export function enabled(context: Identity['context'], op: string) {
  const prefix = op.split('/')[1];
  // Where the Gateway specifies individual routes, module membership alone
  // must not enable sibling routes (e.g. /menu/ does not imply /orders/).
  const family = ['orders', 'menu', 'cart'].includes(prefix)
    ? 'sales'
    : prefix === 'warehouse'
      ? 'warehouses'
      : prefix;
  return context.modules.some((m) => {
    const prefixes = m.prefixes.map((p) => p.trim().replace(/^\/+/, '').split('/')[0]);
    if (prefixes.includes(prefix)) return true;
    if (![family, prefix].includes(m.code.toLowerCase())) return false;
    return !prefixes.some(Boolean) || prefixes.includes(family);
  });
}
export function can(user: Identity, op?: Operation) {
  return !!user.employee && !!op && enabled(user.context, op) && !user.blocked.includes(op);
}
