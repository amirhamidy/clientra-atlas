import { ExternalLink } from 'lucide-react';
import { GATEWAY_ORIGIN } from '@/shared/gateway-origin';
import { record, type Row } from '@/shared/model';
import { dateText } from '@/shared/calendar';
import { translate, count, digits, money, label, searchKey, units } from '@/shared/locale';
const enums = [
  'type',
  'item_type',
  'unit_type',
  'transaction_type',
  'reason',
  'stock_out_reason',
  'payment_type',
  'alert_type',
];
const unitFields = new Set(Object.values(units).flat());
const measurement = /price$|_total$|_amount$|^subtotal$|_percent$|quantity|^minimum_stock|^available_portions$/;
// Foreign keys are references, not counts: never insert thousands separators.
const references = new Set([
  'user', 'order', 'customer', 'category', 'menu_item', 'product', 'warehouse', 'limiting_product',
  'stock_out', 'stock_transaction', 'performed_by', 'confirmed_by', 'acknowledged_by',
]);
const literalFields = new Set(['email', 'username', 'code', 'permission', 'resource', 'action']);
const statuses = new Set(['status', 'stock_status', 'is_active']);
function statusText(key: string, value: unknown) {
  if (key === 'is_active') return String(value) === 'true' ? 'فعال' : 'غیرفعال';
  return translate(String(value));
}

// Only search fields present in the list, not hidden properties of the API response.
export function searchRows(rows: Row[], columns: string[], search: string) {
  const words = search.trim().split(/\s+/).map(searchKey).filter(Boolean);
  if (!words.length) return rows;
  return rows.filter((row) => {
    const cells = columns.map((key) => {
      const value = row[key];
      if (value == null || ['image', 'cover_image', 'avatar', 'file'].includes(key)) return '';
      if (record(value)) return searchKey(String(value.name ?? value.id ?? ''));
      const raw = String(value);
      if (statuses.has(key)) return searchKey(statusText(key, value));
      if (enums.includes(key)) return searchKey(translate(raw));
      if (key.endsWith('_at') || key.endsWith('_date')) return searchKey(dateText(raw));
      return searchKey(key === 'id' ? '#' + raw : raw);
    });
    return words.every((word) => cells.some((cell) => cell.includes(word)));
  });
}

function fileUrl(s: string) {
  try {
    const u = new URL(s, GATEWAY_ORIGIN);
    if (u.origin !== GATEWAY_ORIGIN || u.username || u.password || u.protocol !== 'https:') return '';
    const path = decodeURIComponent(u.pathname);
    if (/(?:^|\/)(?:internal|api|organizations|admin)(?:\/|$)/i.test(path)) return '';
    return u.href;
  } catch {
    return '';
  }
}
export function Value({ field: k, value }: { field: string; value: unknown }) {
  if (value == null || value === '') return <span className="muted">—</span>;
  if (record(value)) return <bdi>{digits(value.name ?? value.id ?? '—')}</bdi>;
  const v = String(value);
  if (statuses.has(k)) {
    const text = statusText(k, value);
    const tone = ['active', 'available', 'success', 'sold', 'resolved', 'true'].includes(v)
      ? 'green'
      : ['low', 'pending', 'in_progress', 'partial'].includes(v)
        ? 'amber'
        : ['out', 'failed', 'cancelled', 'cancel'].includes(v)
          ? 'red'
          : '';
    return <span className={'badge ' + tone}>{text}</span>;
  }
  if (['image', 'avatar', 'cover_image', 'file'].includes(k)) {
    const url = fileUrl(v);
    if (!url) return <span className="muted">پیوند نامعتبر</span>;
    return (
      <a className="file" href={url} target="_blank" rel="noopener noreferrer">
        {k === 'file' ? (
          <>
            پیوست <ExternalLink size={15} />
          </>
        ) : (
          <span
            role="img"
            aria-label={label(k)}
            style={{ backgroundImage: `url(${JSON.stringify(url)})` }}
          />
        )}
      </a>
    );
  }
  if (enums.includes(k)) return <bdi>{translate(v)}</bdi>;
  if (k.endsWith('_at') || k.endsWith('_date')) return <span>{dateText(v)}</span>;
  if (literalFields.has(k)) return <bdi>{v}</bdi>;
  if (k === 'id') return <bdi dir="ltr">#{digits(v)}</bdi>;
  if (k === 'phone_number' || k.endsWith('_id') || references.has(k))
    return <bdi dir="ltr">{digits(v)}</bdi>;
  if (measurement.test(k) || unitFields.has(k)) return <bdi dir="ltr">{money(v)}</bdi>;
  if (typeof value === 'number') return <bdi dir="ltr">{count(value)}</bdi>;
  return <bdi>{digits(v)}</bdi>;
}
const hidden = /password|token|^access$|^refresh$|_display$/i;
export function Facts({ row }: { row: Row }) {
  const fields = Object.entries(row).filter(
    ([k, v]) => !hidden.test(k) && v != null && v !== '' && !(Array.isArray(v) && v.length === 0),
  );
  return (
    <>
      <dl className="facts">
        {fields
          .filter(([, v]) => !Array.isArray(v) && !record(v))
          .map(([k, v]) => (
            <div
              key={k}
              className={['description', 'note', 'address', 'error_message'].includes(k) ? 'full' : ''}
            >
              <dt>{k === 'order' && row.image != null ? 'ترتیب نمایش' : label(k)}</dt>
              <dd>
                <Value field={k} value={v} />
              </dd>
            </div>
          ))}
      </dl>
      {fields.map(([k, v]) =>
        Array.isArray(v) || record(v) ? (
          <div className="nested" key={k}>
            <h3>{label(k)}</h3>
            {(Array.isArray(v) ? v : [v]).map((r, i) => (
              <div key={i} className="inset">
                {record(r) ? <Facts row={r} /> : <Value field={k} value={r} />}
              </div>
            ))}
          </div>
        ) : null,
      )}
    </>
  );
}
