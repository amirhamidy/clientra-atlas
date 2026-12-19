import { createContext, useContext } from 'react';
import { useQuery } from '@tanstack/react-query';
import { can, record, type Identity, type Message, type Row, type Envelope } from './model';
import { label } from './locale';

export const Current = createContext<Identity | null>(null);
export function useIdentity() {
  const user = useContext(Current);
  if (!user) throw Error('Missing session');
  return user;
}
function describe(data: unknown, depth = 0): string {
  if (depth > 5) return '';
  if (typeof data === 'string') return data.slice(0, 400);
  if (Array.isArray(data))
    return data
      .map((d) => describe(d, depth + 1))
      .filter(Boolean)
      .join('، ');
  if (record(data))
    return Object.entries(data)
      .slice(0, 10)
      .map(([k, v]) => [label(k), describe(v, depth + 1)].filter(Boolean).join(': '))
      .join('\n');
  return '';
}
const errors: Record<number, string> = {
  400: 'اطلاعات واردشده معتبر نیست.',
  401: 'نشست معتبر نیست. دوباره وارد شوید.',
  403: 'اجازه انجام این عملیات را ندارید.',
  404: 'مورد درخواستی یافت نشد.',
  409: 'تداخل در تغییرات. اطلاعات را به‌روز کنید.',
  413: 'فایل بزرگ است.',
  429: 'درخواست‌ها بیش از حد مجاز است.',
  502: 'ارتباط با سرویس برقرار نشد.',
  503: 'سرویس موقتاً در دسترس نیست.',
};
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public retryAt = 0,
  ) {
    super(message);
  }
}
export async function request<T>(
  command: string,
  scope = '',
  payload: unknown = {},
  signal?: AbortSignal,
): Promise<T> {
  const headers = new Headers({ 'X-Clientra': 'desk', 'X-Scope': scope });
  const form = payload instanceof FormData;
  if (!form) headers.set('Content-Type', 'application/json');
  let result: Envelope<T>, res: Response;
  try {
    res = await fetch('/api/desk/' + command, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers,
      body: form ? payload : JSON.stringify(payload),
      signal,
    });
    result = await res.json();
  } catch {
    throw new ApiError(0, 'پاسخی دریافت نشد. اتصال اینترنت را بررسی کنید.');
  }
  if (!res.ok) {
    if (res.status === 401 && command === 'data')
      window.dispatchEvent(new CustomEvent('clientra-expired', { detail: scope }));
    const wait = res.headers.get('Retry-After');
    const retryAt = wait ? (/^\d+$/.test(wait) ? Date.now() + Number(wait) * 1000 : Date.parse(wait)) : 0;
    const detail = describe(result.data);
    throw new ApiError(res.status, detail || errors[res.status] || 'عملیات انجام نشد.', retryAt);
  }
  return result.data;
}
export async function send(scope: string, m: Message, multipart = false, signal?: AbortSignal) {
  const { body, ...meta } = m;
  if (body && (multipart || Object.values(body).some((v) => v instanceof File))) {
    const form = new FormData();
    form.set('_meta', JSON.stringify(meta));
    for (const [k, v] of Object.entries(body))
      if (v != null || multipart)
        form.set(
          k,
          v == null ? '' : v instanceof File ? v : typeof v === 'object' ? JSON.stringify(v) : String(v),
        );
    return request<unknown>('data', scope, form, signal);
  }
  return request<unknown>('data', scope, m, signal);
}
export function useData(m?: Message) {
  const user = useIdentity();
  return useQuery({
    queryKey: ['data', user.scope, m],
    enabled: !!m && can(user, m.op),
    queryFn: ({ signal }) => send(user.scope, m!, false, signal),
  });
}
export function collection(value: unknown): { rows: Row[]; total: number; valid: boolean; more: boolean } {
  const data = record(value) ? value : {};
  const list = Array.isArray(value)
    ? value
    : (data.results ?? data.products ?? data.warehouses ?? data.data);
  const rows: Row[] = Array.isArray(list) ? list.filter(record) : [];
  return {
    rows,
    total: typeof data.count === 'number' ? data.count : rows.length,
    valid: Array.isArray(list),
    more: !!data.next,
  };
}
