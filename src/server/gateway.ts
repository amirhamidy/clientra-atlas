import type { Models, Operation } from '@/shared/contract';
import { enabled, record, type Identity, type Row } from '@/shared/model';
import { GATEWAY_ORIGIN } from '@/shared/gateway-origin';
import { Failure, renew, expired, remove, random, maxAge, type Pair, type Session } from './session';
import registry from './registry.json';

export type Result = { status: number; data: unknown; wait?: string };
const orgLogin = '/organizations/api/v1/authenticate/auth/token/';
const accounts = '/accounts/api/v1/auth/';
const contextPath = '/api/v1/platform/context/';
const permissions = 'GET /access/api/v1/users/{user_id}/permissions/' as const;

function target(path: string, method: string, org?: Pair, staff?: Pair) {
  const configured = process.env.CLIENTRA_URL ?? GATEWAY_ORIGIN;
  if (configured !== GATEWAY_ORIGIN && configured !== GATEWAY_ORIGIN + '/')
    throw new Failure(503, 'نشانی درگاه کلاینترا به‌درستی تنظیم نشده است.');
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || path.includes('#'))
    throw new Failure(400, 'مسیر درخواست نامعتبر است.');
  const url = new URL(path, GATEWAY_ORIGIN);
  if (url.origin !== GATEWAY_ORIGIN || url.pathname !== path.split('?')[0])
    throw new Failure(400, 'مسیر درگاه نامعتبر است.');

  const publicAuth = method === 'POST' && [orgLogin, orgLogin + 'refresh/'].includes(path);
  const orgOnly = (method === 'GET' && path === contextPath) ||
    (method === 'POST' && [accounts + 'login/', accounts + 'refresh/'].includes(path));
  const modulePath = /^\/(accounts|access|customers|warehouse|menu|cart|orders)\/api\/v1\//.test(url.pathname);
  if (!publicAuth && !orgOnly && !modulePath) throw new Failure(400, 'مسیر درگاه مجاز نیست.');
  if (Boolean(org) !== !publicAuth || Boolean(staff) !== !(publicAuth || orgOnly))
    throw new Failure(401, 'اعتبار لازم برای این مسیر موجود نیست.');
  return url;
}
async function send(
  path: string,
  method: string,
  body?: Row | FormData,
  org?: Pair,
  staff?: Pair,
): Promise<Result> {
  const url = target(path, method, org, staff);
  const headers = new Headers({ Accept: 'application/json' });
  if (org) headers.set('X-Organization-Token', org.access);
  if (staff) headers.set('Authorization', `Bearer ${staff.access}`);
  if (body && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
      redirect: 'error',
      cache: 'no-store',
    });
    const text = res.status === 204 ? '' : await res.text();
    let data: unknown = null;
    if (text.trim()) {
      try {
        data = JSON.parse(text);
      } catch {
        if (res.ok) throw new Failure(502, 'پاسخ سرویس با قرارداد سازگار نیست.');
      }
    }
    return { status: res.status, data, wait: res.headers.get('retry-after') ?? undefined };
  } catch (e) {
    if (e instanceof Failure) throw e;
    if (e instanceof Error && e.name === 'TimeoutError')
      throw new Failure(504, 'زمان پاسخ‌گویی سرویس تمام شد.');
    throw new Failure(502, 'ارتباط با درگاه برقرار نشد.');
  }
}
function objectData(data: unknown): Row {
  if (!record(data)) return {};
  return record(data.data) && !('access' in data || 'tokens' in data) ? data.data : data;
}
function validToken(value: unknown): value is string {
  return typeof value === 'string' && /^[\x21-\x7e]+$/.test(value);
}
function pair(r: Result, previous?: Pair): Pair {
  if (r.status >= 400)
    throw new Failure(
      r.status,
      r.status === 429
        ? 'تلاش بیش از حد مجاز است.'
        : r.status >= 500
          ? 'سرویس احراز هویت در دسترس نیست.'
          : 'اطلاعات ورود یا اعتبار نشست پذیرفته نشد.',
      r.wait,
    );
  const payload = objectData(r.data);
  const { access, refresh } = record(payload.tokens) ? payload.tokens : payload;
  const token = refresh === undefined ? previous?.refresh : refresh;
  if (!validToken(access) || !validToken(token))
    throw new Failure(502, 'ساختار توکن پاسخ با راهنمای ورود مطابقت ندارد.');
  return { access, refresh: token };
}
function claims(p?: Pair): Row {
  // Hints only; the API enforces authorization and tenant membership.
  try {
    const data = JSON.parse(Buffer.from(p?.access.split('.')[1] || '', 'base64url').toString());
    return record(data) ? data : {};
  } catch {
    return {};
  }
}
const due = (p?: Pair) => {
  const { exp } = claims(p);
  return typeof exp === 'number' && exp * 1000 < Date.now() + 30000;
};
async function refresh(id: string, s: Session, layer: 'org' | 'staff') {
  const current = s[layer];
  if (!current) throw expired();
  return renew(id, layer, current.access, async (latest) => {
    const old = latest[layer];
    if (!old) throw expired();
    const r = await send(
      layer === 'org' ? orgLogin + 'refresh/' : accounts + 'refresh/',
      'POST',
      { refresh: old.refresh },
      layer === 'staff' ? latest.org : undefined,
    );
    return pair(r, old);
  });
}
export async function business(
  id: string,
  session: Session,
  path: string,
  method: string,
  body?: Row | FormData,
) {
  let s = session;
  if (due(s.org)) s = await refresh(id, s, 'org');
  if (due(s.staff)) s = await refresh(id, s, 'staff');
  let r = await send(path, method, body, s.org, s.staff);
  if (r.status === 401) {
    const reason = JSON.stringify(r.data).toLowerCase();
    const layer =
      due(s.org) || /organization|org_token|orgtoken/.test(reason)
        ? 'org'
        : due(s.staff) || /employee|token_not_valid|access token|jwt/.test(reason)
          ? 'staff'
          : null;
    if (layer) {
      s = await refresh(id, s, layer);
      if (method !== 'GET')
        throw new Failure(409, 'نشست تمدید شد. وضعیت عملیات را بررسی کنید؛ درخواست دوباره ارسال نشد.');
      r = await send(path, method, body, s.org, s.staff);
    }
    if (r.status === 401) {
      await remove(id);
      throw expired();
    }
  }
  return r;
}
export async function organization(credentials: Row): Promise<Session> {
  const org = pair(await send(orgLogin, 'POST', credentials));
  const r = await send(contextPath, 'GET', undefined, org);
  const c = r.data;
  if (
    r.status !== 200 ||
    !record(c) ||
    !record(c.organization) ||
    typeof c.organization.name !== 'string' ||
    typeof c.organization.slug !== 'string' ||
    !Array.isArray(c.modules) ||
    !c.modules.every(
      (m) =>
        record(m) &&
        typeof m.code === 'string' &&
        Array.isArray(m.prefixes) &&
        m.prefixes.every((p) => typeof p === 'string'),
    )
  )
    throw new Failure(r.status >= 400 ? r.status : 502, 'اطلاعات سازمان و ماژول‌ها دریافت نشد.', r.wait);
  if (c.organization.slug !== 'clientra-test')
    throw new Failure(403, 'این نسخه فقط برای سازمان آزمایشی clientra-test مجاز است.');
  const context: Models['PlatformContext'] = {
    organization: { name: c.organization.name, slug: c.organization.slug },
    modules: c.modules.map(({ code, prefixes }) => ({ code, prefixes })),
  };
  const expires = Date.now() + maxAge * 1000;
  return { org, expires, view: { scope: random(), context, blocked: [] } };
}
function policy(grants?: string[]): Operation[] {
  let rules: unknown;
  try {
    rules = JSON.parse(process.env.CLIENTRA_PERMISSIONS || '{}');
  } catch {
    throw new Failure(503, 'تنظیمات مجوزهای برنامه معتبر نیست.');
  }
  if (!record(rules) || Object.entries(rules).some(([op, code]) =>
    !Object.hasOwn(registry, op) || typeof code !== 'string' || !code.trim() || code !== code.trim(),
  )) throw new Failure(503, 'نگاشت عملیات و مجوزهای برنامه معتبر نیست.');
  const map = rules;
  return (Object.keys(registry) as Operation[]).filter((op) => {
    const code = map[op];
    return typeof code === 'string' ? !grants?.includes(code) : process.env.STRICT_PERMISSIONS === '1';
  });
}
function accountId(profile: Row, login: Row, staff: Pair) {
  const userId = (value: unknown) => record(value) ? value.id : value;
  const candidates = [profile.user_id, userId(profile.user), login.user_id, userId(login.user)];
  // Only treat /me/ as an account if it is not a profile linked to another user.
  if (profile.user == null && profile.user_id == null && typeof profile.username === 'string')
    candidates.push(profile.id);
  const ids = new Set<number>();
  for (const raw of candidates) {
    if (typeof raw !== 'number' && !(typeof raw === 'string' && /^\d+$/.test(raw))) continue;
    if (Number.isSafeInteger(Number(raw)) && Number(raw) > 0) ids.add(Number(raw));
  }
  if (ids.size > 1) throw new Failure(502, 'شناسه حساب در پاسخ‌های ورود یکسان نیست.');
  if (ids.size) return [...ids][0];
  // A hint for the authenticated permissions lookup, never a permission grant.
  const hint = claims(staff).user_id;
  if (typeof hint !== 'number' && !(typeof hint === 'string' && /^\d+$/.test(hint))) return;
  return Number.isSafeInteger(Number(hint)) && Number(hint) > 0 ? Number(hint) : undefined;
}
export async function employee(id: string, session: Session, credentials: Row): Promise<Session> {
  const s = due(session.org) ? await refresh(id, session, 'org') : session;
  if (!enabled(s.view.context, 'POST /accounts/api/v1/auth/login/'))
    throw new Failure(403, 'ماژول حساب‌های کاربری برای این سازمان فعال نیست.');
  const r = await send(accounts + 'login/', 'POST', credentials, s.org);
  if (r.status === 401 && /organization|org_token|orgtoken/i.test(JSON.stringify(r.data))) {
    await refresh(id, s, 'org');
    throw new Failure(409, 'نشست سازمان تمدید شد. دوباره برای ورود کارمند اقدام کنید.');
  }
  const staff = pair(r);
  const login = objectData(r.data);
  const me = await send(accounts + 'me/', 'GET', undefined, s.org, staff);
  if (me.status !== 200 && me.status !== 204)
    throw new Failure(me.status >= 400 ? me.status : 502, 'حساب کارمند تأیید نشد.', me.wait);
  const profile = objectData(me.data);
  const userId = accountId(profile, login, staff);
  const view: Identity = {
    scope: random(),
    context: s.view.context,
    blocked: [],
    employee: {
      id: userId,
      username: String(credentials.username),
      name: typeof profile.full_name === 'string' ? profile.full_name : undefined,
    },
  };
  if (userId && enabled(view.context, permissions)) {
    const perms = await send(`/access/api/v1/users/${userId}/permissions/`, 'GET', undefined, s.org, staff);
    if (perms.status === 401 || perms.status === 429 || perms.status >= 500)
      throw new Failure(perms.status, 'دریافت مجوزهای کارمند ممکن نشد.', perms.wait);
    if (perms.status === 200) {
      const entries = Array.isArray(perms.data) ? perms.data : objectData(perms.data).results;
      if (!Array.isArray(entries)) throw new Failure(502, 'ساختار فهرست مجوزها معتبر نیست.');
      view.grants = entries
        .filter((p) => record(p) && p.is_active === true && typeof p.code === 'string')
        .map((p) => p.code);
    }
  }
  view.blocked = policy(view.grants);
  return { ...s, staff, view };
}
