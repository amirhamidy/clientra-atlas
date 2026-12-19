import { dateText, validDay } from '@/shared/calendar';
import { digits, label, latin, translate } from '@/shared/locale';
import type { Params, Row } from '@/shared/model';
import type { Field, Resource } from '../catalog/schema';

export function positiveId(raw: unknown) {
  const value = latin(String(raw ?? '').trim());
  if (!/^[1-9]\d*$/.test(value)) return;
  const id = Number(value);
  return Number.isSafeInteger(id) ? id : undefined;
}

// One allowlist for both filter controls and URLs. Never forward the raw query.
export function filterValue(field: Field, raw: unknown) {
  const value = String(raw ?? '');
  switch (field.kind) {
    case 'lookup':
    case 'int':
      return positiveId(value);
    case 'choice':
      if (field.choices?.includes(value)) return value;
      break;
    case 'date':
      return validDay(value) ? value : undefined;
  }
}

export function readFilters(resource: Resource, query: Pick<URLSearchParams, 'get'>): Params {
  const params: Params = {};
  for (const field of resource.filters ?? []) {
    const value = filterValue(field, query.get(field.key));
    if (value !== undefined) params[field.key] = value;
  }
  for (const [from, to] of datePairs) {
    if (reversed(params, from, to)) {
      delete params[from];
      delete params[to];
    }
  }
  return params;
}

const datePairs = [
  ['date_from', 'date_to'],
  ['created_from', 'created_to'],
  ['confirmed_from', 'confirmed_to'],
];
function reversed(params: Params, from: string, to: string) {
  // Both dates have already been validated and are in YYYY-MM-DD format.
  return params[from] && params[to] && String(params[from]) > String(params[to]);
}

export function validateFilters(fields: Field[], draft: Row): { params: Params } | { error: string; path: string } {
  const params: Params = {};
  for (const field of fields) {
    const raw = draft[field.key];
    if (raw == null || raw === '') continue;
    const value = filterValue(field, raw);
    if (value === undefined) return {
      path: field.key,
      error: field.kind === 'int' ? 'عدد صحیح بزرگ‌تر از صفر وارد کنید.' : `«${field.label || label(field.key)}» را درست وارد کنید.`,
    };
    params[field.key] = value;
  }
  for (const [from, to] of datePairs) {
    if (reversed(params, from, to)) {
      return { path: to, error: 'تاریخ پایان نباید قبل از تاریخ شروع باشد.' };
    }
  }
  return { params };
}

export function filterText(field: Field, value: Params[string]) {
  if (field.kind === 'date') return dateText(String(value));
  if (field.kind === 'choice') return translate(String(value));
  return digits(value);
}

export function filterSuffix(filters: Params) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) params.set(key, String(value));
  return params.size ? `?${params}` : '';
}
