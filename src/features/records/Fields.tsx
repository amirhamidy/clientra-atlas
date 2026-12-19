import { Fragment, useEffect, useId, useRef } from 'react';
import { CircleAlert, FileUp, Paperclip, Plus, Trash2, X } from 'lucide-react';
import { type Row, record } from '@/shared/model';
import { count, digits, label, money, latin, translate, units } from '@/shared/locale';
import { DigitInput } from '@/shared/ui';
import type { Field } from '../catalog/schema';
import DatePicker from './DatePicker';
import Lookup, { type Props } from './Lookup';
import { FieldError, fileTypes, initial } from './serialize';

export function inputError(form: HTMLFormElement) {
  for (const input of form.querySelectorAll<HTMLInputElement>('.form-field input[type=email]')) {
    const path = input.closest<HTMLElement>('[data-path]')?.dataset.path;
    if (path && input.validity.typeMismatch) return new FieldError(path, 'ایمیل را درست وارد کنید.');
  }
}

function Control(props: Props & { filter?: boolean }) {
  const { field: f, value, onChange, id, invalid, describedBy, filter } = props;
  const attrs = { id, 'aria-invalid': invalid, 'aria-describedby': describedBy, required: f.required };
  const v = String(value ?? '');
  if (f.kind === 'date') return <DatePicker {...props} />;
  if (f.kind === 'lookup') return <Lookup {...props} />;
  if (f.kind === 'switch') return (
    <button id={id} type="button" role="switch" aria-checked={!!value} className="switch"
      aria-describedby={describedBy} onClick={() => onChange(!value)}>
      <i aria-hidden />{value ? 'فعال' : 'غیرفعال'}
    </button>
  );
  if (f.kind === 'choice') return (
    <select {...attrs} value={v} onChange={(e) => onChange(e.target.value)}>
      <option value="">{filter ? 'همه' : 'انتخاب کنید'}</option>
      {f.choices?.map((x) => <option key={x} value={x}>{translate(x)}</option>)}
    </select>
  );
  if (f.kind === 'area') return (
    <textarea {...attrs} value={v} rows={3} maxLength={f.maxlength} dir="auto"
      onChange={(e) => onChange(e.target.value)} />
  );
  if (f.kind === 'file') {
    const file = typeof File !== 'undefined' && value instanceof File ? value : undefined;
    return (
      <div className="attachment">
        <label className="file-target">
          <input {...attrs} type="file" accept={fileTypes(f.key)} aria-required={f.required} required={false}
            onChange={(event) => {
              const next = event.target.files?.[0];
              if (next) onChange(next);
              // The selected file lives in form state. Allow selecting the same file again.
              event.target.value = '';
            }} />
          {file ? <Paperclip size={20} /> : <FileUp size={21} />}
          {file && <span><bdi>{file.name}</bdi> <small>{count(Math.ceil(file.size / 1024))} کیلوبایت</small></span>}
          <strong>{file ? 'تغییر فایل' : 'انتخاب فایل'}</strong>
        </label>
        {file && <button type="button" className="icon danger-text" aria-label="حذف فایل انتخابی"
          onClick={() => { onChange(undefined); if (id) document.getElementById(id)?.focus(); }}><X size={19} /></button>}
      </div>
    );
  }
  const kind = f.kind || 'text';
  if (kind === 'tel' || kind === 'int' || kind === 'decimal' || kind === 'float') {
    const fractional = kind === 'float' || (kind === 'decimal' && !!f.places);
    return <DigitInput {...attrs} value={v} onValue={onChange} maxLength={f.maxlength} dir="ltr"
      type={kind === 'tel' ? 'tel' : 'text'} autoComplete="off" inputMode={fractional ? 'decimal' : 'numeric'} />;
  }
  return (
    <input {...attrs} value={v} type={kind === 'email' || kind === 'password' ? kind : 'text'}
      autoComplete={kind === 'password' ? 'new-password' : 'off'}
      minLength={kind === 'password' ? f.min : undefined} maxLength={f.maxlength}
      dir={kind === 'text' ? 'auto' : 'ltr'}
      onChange={(e) => onChange(e.target.value)} />
  );
}

function hint(field: Field, value: unknown) {
  if (field.hint) return field.hint;
  if (field.kind === 'file') return <>
    حداکثر ۵ مگابایت · <bdi dir="ltr">{fileTypes(field.key).replaceAll('.', '').split(',').join(' / ').toUpperCase()}</bdi>
  </>;
  if (field.kind === 'password' && field.min) return `حداقل ${digits(field.min)} کاراکتر`;
  if (field.key.endsWith('_percent')) return 'از ۰ تا ۱۰۰';
  if (field.key === 'price') {
    const price = latin(String(value ?? '').trim());
    if (/^\d{4,}(\.\d+)?$/.test(price)) return <bdi dir="ltr">{money(price)}</bdi>;
  }
}

export function FormField({ path, error, full, ...props }: Props & {
  path: string; error?: FieldError; full?: boolean; filter?: boolean;
}) {
  const { field, value } = props;
  const id = useId();
  const invalid = error?.path === path;
  const help = hint(field, value);
  const describedBy = [invalid && `${id}-error`, help && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  useEffect(() => {
    if (!invalid) return;
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    el?.closest('.field')?.scrollIntoView({ block: 'center' });
  }, [invalid, error, id]);
  return (
    <div className={'field form-field' + (full ? ' full' : '') + (invalid ? ' invalid' : '')} data-path={path}>
      <label htmlFor={id}>{field.label || label(field.key)}{field.required && <em aria-hidden> *</em>}</label>
      <Control {...props} id={id} describedBy={describedBy} invalid={invalid} />
      {invalid && <small className="field-error" id={`${id}-error`} role="alert">
        <CircleAlert size={15} aria-hidden />{error.message}
      </small>}
      {help && <small id={`${id}-hint`}>{help}</small>}
    </div>
  );
}

type FieldProps = {
  fields: Field[];
  state: Row;
  change: (v: Row) => void;
  warehouse?: number;
  error?: FieldError;
  prefix?: string;
  titles: Record<string, string>;
  remember: (key: string, title: string) => void;
};

function Lines({ field, rows, update, ...nested }: Omit<FieldProps, 'fields' | 'state' | 'change'> & {
  field: Field; rows: Row[]; update: (rows: Row[]) => void;
}) {
  const list = useRef<HTMLElement>(null);
  const name = field.label || label(field.key);
  function focusRow(index: number) {
    requestAnimationFrame(() => {
      const row = list.current?.querySelectorAll<HTMLElement>('[data-form-row]')[index];
      row?.querySelector<HTMLElement>('.field :is(input,select,button,textarea):not(:disabled)')?.focus();
    });
  }
  return (
    <section className="full lines" ref={list} aria-label={name}>
      <div className="row"><strong>{name} <em aria-hidden>*</em></strong><small aria-live="polite">{digits(rows.length)} ردیف</small></div>
      {rows.map((r, i) => (
        <div className="inset" key={i} data-form-row role="group" aria-label={`ردیف ${digits(i + 1)}`}>
          <div className="row">
            <strong>ردیف {digits(i + 1)}</strong>
            {rows.length > 1 && <button type="button" className="icon danger-text"
              aria-label={`حذف ردیف ${digits(i + 1)}`} onClick={() => {
                update(rows.filter((_, j) => i !== j));
                focusRow(Math.min(i, rows.length - 2));
              }}><Trash2 size={17} /></button>}
          </div>
          <Fields {...nested} fields={field.children!} state={r} prefix={`${nested.prefix}${i}.`}
            change={(updated) => update(rows.map((item, j) => i === j ? updated : item))} />
        </div>
      ))}
      <button type="button" className="btn add-line" onClick={() => {
        update([...rows, initial(field.children!)]);
        focusRow(rows.length);
      }}><Plus size={18} />افزودن ردیف</button>
    </section>
  );
}

export default function Fields({ fields, state, change, warehouse, prefix = '', ...shared }: FieldProps) {
  function set(key: string, v: unknown) {
    const next = { ...state, [key]: v };
    if (key === 'unit_type') next.units = {};
    if (key === 'warehouse_id' && state.warehouse_id && String(state.warehouse_id) !== String(v)
      && Array.isArray(next.components)) {
      next.components = next.components.map((r) => ({ ...r, product_id: '' }));
    }
    change(next);
  }
  return (
    <div className="fields">
      {fields.map((f) => {
        const k = f.key, path = prefix + k, value = state[k];
        if (f.kind === 'units') {
          const unit = String(state.unit_type);
          if (!units[unit]) return null;
          return (
            <div key={k} className="full inset">
              <strong>مشخصات واحد · {translate(unit)}</strong>
              <Fields {...shared} prefix={`${path}.`}
                fields={units[unit].map((key) => ({ key, kind: unit === 'count' ? 'int' : 'float' }))}
                state={record(value) ? value : {}} change={(v) => set(k, v)} />
            </div>
          );
        }
        if (f.kind === 'lines') return (
          <Lines key={k} {...shared} field={f} rows={Array.isArray(value) ? value : []} prefix={`${path}.`}
            warehouse={Number(state.warehouse_id)} update={(rows) => set(k, rows)} />
        );
        return (
          <Fragment key={k}>
            {f.section && <h3 className="full form-section">{f.section}</h3>}
            <FormField field={f} value={value} path={path} error={shared.error} warehouse={warehouse}
              full={f.kind === 'area' || f.kind === 'file' || fields.length === 1}
              selectedTitle={f.kind === 'lookup' ? shared.titles[`${f.source}:${value}`] || '' : undefined}
              onChange={(v, name) => {
                if (name) shared.remember(`${f.source}:${v}`, name);
                set(k, v);
              }} />
          </Fragment>
        );
      })}
    </div>
  );
}
