import { NextRequest, NextResponse } from 'next/server';
import { business, employee, organization } from '@/server/gateway';
import { create, cookie, expired, Failure, load, remove, type Session } from '@/server/session';
import registry from '@/server/registry.json';
import { can, record, type Row } from '@/shared/model';

export const runtime = 'nodejs';
const bad = () => new Failure(400, 'درخواست نامعتبر است.');
function reply(status: number, data: unknown, wait?: string) {
  const r = NextResponse.json(
    { status, data },
    { status: status === 204 ? 200 : status, headers: { 'Cache-Control': 'private, no-store' } },
  );
  if (wait) r.headers.set('Retry-After', wait);
  return r;
}
function identity(s?: Session) {
  return s ? { ...s.view, remainingMs: Math.max(0, s.expires - Date.now()) } : null;
}
async function replace(id: string, s?: Session) {
  const next = s ? await create(s) : '';
  await remove(id);
  const response = reply(200, identity(s));
  response.cookies.set(cookie, next, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: s ? Math.floor((s.expires - Date.now()) / 1000) : 0,
  });
  return response;
}
function credentials(data: Row) {
  if (
    typeof data.username !== 'string' ||
    !data.username.trim() ||
    typeof data.password !== 'string' ||
    !data.password ||
    data.password.length > 1024
  )
    throw bad();
  return { username: data.username.trim(), password: data.password };
}
async function input(req: NextRequest): Promise<{ meta: Row; file?: FormData }> {
  if (Number(req.headers.get('content-length')) > 6 * 1024 * 1024)
    throw new Failure(413, 'حجم درخواست بیش از حد مجاز است.');
  const mime = req.headers.get('content-type') || '';
  if (mime.startsWith('multipart/form-data')) {
    const file = await req.formData();
    const meta = JSON.parse(String(file.get('_meta')));
    file.delete('_meta');
    if (!record(meta)) throw bad();
    for (const item of file.values())
      if (typeof item !== 'string' && item.size > 5 * 1024 * 1024)
        throw new Failure(413, 'حداکثر حجم فایل ۵ مگابایت است.');
    return { meta, file };
  }
  if (!mime.startsWith('application/json')) throw bad();
  const meta: unknown = await req.json();
  if (!record(meta)) throw bad();
  return { meta };
}
async function forward(id: string, s: Session, m: Row, file?: FormData) {
  if (!s.staff) throw expired();
  if (typeof m.op !== 'string' || !Object.hasOwn(registry, m.op)) throw bad();
  const op = m.op as keyof typeof registry;
  if (!can(s.view, op)) throw new Failure(403, 'این عملیات برای شما فعال نیست.');
  const rule: { query: string[]; formats: Record<string, string[]> } = registry[op];
  const [method, template] = op.split(' ');
  const path = template.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (key === 'permission_code') {
      if (typeof m.code !== 'string' || !/^[\w:.-]{1,200}$/.test(m.code) || /^\.{1,2}$/.test(m.code))
        throw bad();
      return encodeURIComponent(m.code);
    }
    if (!Number.isSafeInteger(m.id) || Number(m.id) < 1) throw bad();
    return String(m.id);
  });
  const query = new URLSearchParams();
  if (record(m.params))
    for (const [k, v] of Object.entries(m.params)) {
      if (!rule.query.includes(k) || !['number', 'boolean', 'string'].includes(typeof v)) throw bad();
      query.set(k, String(v));
    }
  const body = file ?? (record(m.body) ? m.body : undefined);
  if (body) {
    const fields = rule.formats[file ? 'multipart/form-data' : 'application/json'];
    if (!fields || [...(file?.keys() ?? Object.keys(body))].some((k) => !fields.includes(k))) throw bad();
  } else if (Object.keys(rule.formats).length) throw bad();
  const r = await business(id, s, path + (query.size ? '?' + query : ''), method, body);
  return reply(r.status, r.status >= 500 ? null : r.data, r.wait);
}
export async function POST(req: NextRequest, { params }: { params: Promise<{ command: string }> }) {
  try {
    if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN)
      throw new Failure(503, 'مبدأ برنامه پیکربندی نشده است.');
    const origin = process.env.APP_ORIGIN || req.nextUrl.origin;
    if (req.headers.get('x-clientra') !== 'desk' || req.headers.get('origin') !== origin)
      throw new Failure(403, 'مبدأ درخواست مجاز نیست.');
    const { command } = await params;
    const id = req.cookies.get(cookie)?.value || '';
    const s = await load(id);
    if (command === 'state') return reply(200, identity(s));
    if ((req.headers.get('x-scope') || '') !== (s?.view.scope || '')) throw expired();
    if (command === 'logout') return await replace(id);
    const { meta, file } = await input(req);
    if (command === 'organization' && !s) return await replace(id, await organization(credentials(meta)));
    if (!s) throw expired();
    if (command === 'employee' && !s.staff)
      return await replace(id, await employee(id, s, credentials(meta)));
    if (command === 'data') return await forward(id, s, meta, file);
    throw bad();
  } catch (e) {
    if (e instanceof Failure) return reply(e.status, { detail: e.message }, e.wait);
    if (e instanceof SyntaxError) return reply(400, null);
    return reply(503, { detail: 'ارتباط با سرویس نشست ممکن نیست.' });
  }
}
