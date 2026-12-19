import { todayInIran, validDay } from '@/shared/calendar';
import { type Row, record } from '@/shared/model';
import { label, latin, units, digits } from '@/shared/locale';
import type { Action, Field } from '../catalog/schema';

export function initial(fields: Field[], source: Row = {}): Row {
  const state: Row = {};
  for (const f of fields) {
    const v = source[f.key];
    if (f.kind === 'lines')
      state[f.key] =
        Array.isArray(v) && v.length ? v.map((row) => initial(f.children!, row)) : [initial(f.children!)];
    else if (f.kind === 'units') {
      const unit = String(source.unit_type),
        detail = source[unit + '_unit_detail'];
      state.units = record(detail)
        ? Object.fromEntries((units[unit] || []).map((k) => [k, detail[k] ?? '']))
        : {};
    } else if (f.kind !== 'file') state[f.key] = v ?? f.initial ?? '';
  }
  return state;
}
// Resolve names already present in detail responses without fetching extra lists.
export function lookupTitles(fields: Field[], source: Row, names: Record<string, string> = {}) {
  for (const f of fields) {
    const value = source[f.key];
    if (f.kind === 'lines' && Array.isArray(value)) {
      for (const row of value) if (record(row)) lookupTitles(f.children!, row, names);
    } else if (f.kind === 'lookup' && value != null && value !== '') {
      const key = f.key.replace(/_id$/, '');
      const detail = source[`${key}_detail`];
      const name = source[`${key}_name`] ?? (record(detail) ? detail.name : undefined);
      if (typeof name === 'string' && name) names[`${f.source}:${value}`] = digits(name);
    }
  }
  return names;
}

// UI paths follow the form schema, never the transformed API keys.
export class FieldError extends Error {
  constructor(public path: string, message: string) {
    super(message);
  }
}
export function fileTypes(key: string) {
  return key === 'file' ? '.pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.txt' : '.png,.jpg,.jpeg,.webp';
}
function price(value: string, places: number, key: string, path: string) {
  const size = places === 6 ? 14 : places === 2 ? (key === 'price' ? 18 : 3) : 100;
  const pattern = new RegExp(`^\\d{1,${size}}${places ? `(?:\\.\\d{1,${places}})?` : ''}$`);
  if (key === 'quantity' && Number(value) <= 0)
    throw new FieldError(path, 'مقدار باید بیشتر از صفر باشد.');
  if (key.endsWith('_percent') && Number(value) > 100)
    throw new FieldError(path, 'درصد باید بین ۰ و ۱۰۰ باشد.');
  if (!pattern.test(value))
    throw new FieldError(path, places
      ? `برای ${label(key)} عددی با حداکثر ${digits(places)} رقم اعشار وارد کنید.`
      : `برای ${label(key)} عدد صحیح و بدون علامت وارد کنید.`);
  return value;
}
function serialize(fields: Field[], values: Row, base?: Row, replace = false, prefix = ''): Row {
  const out: Row = {};
  for (const f of fields) {
    const { kind, key } = f;
    const v = values[key];
    const path = prefix + key;
    const name = f.label || label(key);
    const missing = () => new FieldError(path, kind === 'lookup' || kind === 'choice' || kind === 'date'
      ? `${name} را انتخاب کنید.` : `${name} را وارد کنید.`);
    if (kind === 'units') {
      const unit = String(values.unit_type);
      if (!units[unit] || !record(v)) continue;
      const nested = serialize(
        units[unit].map((k) => ({
          key: k,
          kind: unit === 'count' ? 'int' : 'float',
          min: 0,
          max: unit === 'count' ? 2147483647 : undefined,
          nullable: true,
        })),
        v,
        base?.unit_type === unit && record(base.units) ? base.units : undefined,
        false,
        `${path}.`,
      );
      if (Object.keys(nested).length) out[unit + '_unit_data'] = nested;
      continue;
    }
    if (kind === 'lines') {
      if (!Array.isArray(v) || !v.length) throw Error(`دست‌کم یک ردیف برای ${name} لازم است.`);
      if (base && JSON.stringify(v) === JSON.stringify(base[key])) continue;
      out[key] = v.map((r, i) => serialize(f.children!, r, undefined, false, `${path}.${i}.`));
      continue;
    }
    if (kind === 'file') {
      if (v instanceof File) {
        if (v.size > 5 * 1024 * 1024) throw new FieldError(path, 'فایل نباید بیشتر از ۵ مگابایت باشد.');
        if (!fileTypes(key).split(',').some((ext) => v.name.toLowerCase().endsWith(ext)))
          throw new FieldError(path, 'نوع فایل مجاز نیست. یکی از قالب‌های زیر را انتخاب کنید.');
        out[key] = v;
      } else if (f.required) throw new FieldError(path, `${name} را انتخاب کنید.`);
      continue;
    }
    const value = kind === 'password' ? String(v ?? '') : String(v ?? '').trim();
    if (!value && f.required) throw missing();
    if (base && String(base[key] ?? '') === String(v ?? '')) continue;
    if (!value) {
      if ((base || replace) && f.nullable) out[key] = null;
      else if ((base || replace) && (!kind || ['text', 'area', 'email'].includes(kind))) out[key] = '';
      else if (base && ['decimal', 'float', 'int', 'date', 'choice'].includes(kind || ''))
        throw new FieldError(path, `مقدار ${name} را مشخص کنید.`);
      continue;
    }
    if (kind === 'date') {
      if (!validDay(value)) throw new FieldError(path, 'تاریخ را دوباره انتخاب کنید.');
      if (key === 'birth_date' && Date.parse(value) > todayInIran())
        throw new FieldError(path, 'تاریخ تولد نمی‌تواند بعد از امروز باشد.');
      out[key] = value;
      continue;
    }
    if (key === 'username' && !/^[\p{L}\p{N}_.@+\-]+$/u.test(value))
      throw new FieldError(path, 'در نام کاربری فقط حرف، عدد، نقطه و نشانه‌های @، +، - و _ مجازند.');
    if (f.maxlength != null && value.length > f.maxlength)
      throw new FieldError(path, `${name} نباید بیشتر از ${digits(f.maxlength)} حرف باشد.`);
    if (kind === 'password' && value.length < (f.min ?? 1))
      throw new FieldError(path, `${name} باید حداقل ${digits(f.min ?? 1)} کاراکتر باشد.`);
    if (kind === 'choice' && !f.choices?.includes(value)) throw new FieldError(path, `${name} معتبر نیست.`);
    const s = latin(value);
    if (kind === 'int' && !/^\d+$/.test(s))
      throw new FieldError(path, `برای ${name} عدد صحیح وارد کنید.`);
    if (kind === 'decimal') out[key] = price(s, f.places ?? 0, key, path);
    else if (
      kind === 'int' ||
      kind === 'float' ||
      (kind === 'lookup' && f.source !== 'permissions') ||
      key === 'type'
    ) {
      const n = Number(s),
        whole = kind !== 'float';
      if (
        !/^\d+(\.\d+)?$/.test(s) ||
        !Number.isFinite(n) ||
        (whole && !Number.isSafeInteger(n)) ||
        n < (f.min ?? 1) ||
        (f.max != null && n > f.max)
      )
        throw new FieldError(path, kind === 'lookup' ? `شناسهٔ ${name} معتبر نیست.`
          : `برای ${name} عدد${whole ? ' صحیح' : ''} از ${digits(f.min ?? 1)} ${f.max != null ? `تا ${digits(f.max)}` : 'به بالا'} وارد کنید.`);
      out[key] = n;
    } else if (kind === 'switch') out[key] = !!v;
    else if (kind === 'tel') {
      if (!/^09\d{9}$/.test(s))
        throw new FieldError(path, 'شماره موبایل باید ۱۱ رقم باشد و با ۰۹ شروع شود.');
      out[key] = s;
    } else out[key] = value;
  }
  return out;
}
export function payload(action: Action, state: Row, row: Row, original: Row) {
  if (!action.fields) return;
  const base = action.op.startsWith('PATCH ') ? original : undefined;
  const body = serialize(action.fields, state, base, action.op.startsWith('PUT '));
  const seed = action.seed?.(row) ?? {};
  for (const [key, v] of Object.entries(seed)) if (!action.fields.some((f) => f.key === key)) body[key] = v;
  if (!Object.keys(body).length) throw Error('هنوز چیزی را تغییر نداده‌اید.');
  if (action.op.endsWith('/status/') && row.status === body.status)
    throw new FieldError('status', 'وضعیت جدید با وضعیت فعلی یکسان است.');
  return body;
}
