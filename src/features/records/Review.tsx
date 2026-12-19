import { Check, ClipboardCheck, LoaderCircle, PenLine } from 'lucide-react';
import { digits, label, money } from '@/shared/locale';
import { record, type Row } from '@/shared/model';
import { Panel } from '@/shared/ui';
import type { Action, Field } from '../catalog/schema';
import { Facts, Value } from './Value';

type Summary = { fields: Field[]; body: Row; titles: Record<string, string> };

function reviewValue(field: Field, value: unknown, titles: Summary['titles']) {
  if (field.kind === 'password') return <span className="muted">برای امنیت نمایش داده نمی‌شود</span>;
  if (value == null || value === '') return <span className="danger-text">پاک می‌شود</span>;
  if (field.kind === 'file') return <bdi>{value instanceof File ? value.name : 'فایل انتخاب‌شده'}</bdi>;
  if (field.kind === 'lookup') {
    const name = titles[`${field.source}:${value}`];
    return <>{name && <><bdi>{name}</bdi> · </>}<bdi dir="ltr">
      {field.source === 'permissions' ? String(value) : '#' + digits(value)}
    </bdi></>;
  }
  if (field.kind === 'lines' && Array.isArray(value)) return value.map((line, index) => (
    <div className="inset" key={index}>
      <strong>ردیف {digits(index + 1)}</strong>
      <SummaryFields fields={field.children!} body={line} titles={titles} />
    </div>
  ));
  if (field.kind === 'units' && record(value)) return (
    <SummaryFields fields={Object.keys(value).map((key) => ({ key }))} body={value} titles={titles} />
  );
  if (field.kind === 'decimal') return <bdi dir="ltr">{money(String(value))}</bdi>;
  return <Value field={field.key} value={value} />;
}

// Read only the submitted fields, so PATCH reviews omit untouched values.
function SummaryFields({ fields, body, titles }: Summary) {
  return (
    <dl className="facts review-facts">
      {fields.map((field) => {
        const units = field.kind === 'units';
        const key = units ? Object.keys(body).find((k) => k.endsWith('_unit_data')) : field.key;
        if (!key || !Object.hasOwn(body, key)) return null;
        const wide = units || field.kind === 'lines' || field.kind === 'area';
        return (
          <div key={key} className={wide ? 'full' : undefined}>
            <dt>{units ? 'مشخصات واحد' : field.label || label(key)}</dt>
            <dd>{reviewValue(field, body[key], titles)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

type Props = Omit<Summary, 'fields'> & {
  action: Action;
  caption: string;
  row: Row;
  busy: boolean;
  back: () => void;
  confirm: () => void;
};

export default function Review({ action, caption, row, body, titles, busy, back, confirm }: Props) {
  return (
    <Panel title="بررسی اطلاعات" eyebrow={`${action.title} · ${caption}`} icon={ClipboardCheck}
      onClose={back} locked={busy}>
      <div className="sheet-form review">
        <div className="sheet-content">
          {action.confirm && <p className="notice">{action.confirm}</p>}
          {action.op.endsWith('/status/') && row.status != null && (
            <div>وضعیت فعلی: <Value field="status" value={row.status} /></div>
          )}
          <SummaryFields fields={action.fields ?? []} body={body} titles={titles} />
          {action.op.endsWith('/status/') && Array.isArray(row.items) && <Facts row={{ items: row.items }} />}
        </div>
        <div className="sheet-actions actions">
          <button type="button" className={'btn ' + (action.danger ? 'destructive' : 'primary')}
            disabled={busy} onClick={confirm}>
            {busy ? <LoaderCircle className="spin" size={18} /> : <Check size={18} />}
            {busy ? 'در حال ثبت…' : 'تأیید و ثبت'}
          </button>
          <button type="button" className="btn subtle" disabled={busy} onClick={back}>
            <PenLine size={16} />اصلاح اطلاعات
          </button>
        </div>
      </div>
    </Panel>
  );
}
