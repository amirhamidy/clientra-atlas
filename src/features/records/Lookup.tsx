import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search, Check, PenLine, List, X } from 'lucide-react';
import { collection, useData, useIdentity } from '@/shared/client';
import { can, type Row } from '@/shared/model';
import { digits, latin, label, money, searchKey } from '@/shared/locale';
import { DigitInput, Panel, Problem, Loading } from '@/shared/ui';
import { catalog } from '../catalog';
import { type Field, productList, salesWarehouses } from '../catalog/schema';
import { positiveId } from './filters';

export type Props = {
  field: Field;
  value: unknown;
  onChange: (v: unknown, title?: string) => void;
  warehouse?: number;
  selectedTitle?: string;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
};
function key(row: Row, source?: string) {
  return source === 'permissions' ? row.code : (row.id ?? row.product_id ?? row.warehouse_id);
}
function title(row: Row) {
  const name = row.name || row.full_name || row.product_name || row.warehouse_name;
  return name ? digits(name) : String(row.username || '');
}
function identifier(value: unknown, code: boolean) {
  return code ? String(value) : `#${digits(value)}`;
}

// Keep the draft inside the dialog: cancelling never changes the form or its URL filters.
function Picker({ field, value, warehouse, close, choose }: Pick<Props, 'field' | 'value' | 'warehouse'> & {
  close: () => void;
  choose: (id: string, name?: string) => void;
}) {
  const user = useIdentity();
  const source = field.source, code = source === 'permissions', scoped = source === 'salesProducts';
  const resource = catalog[source || ''];
  const op = scoped ? productList : source === 'salesWarehouses' ? salesWarehouses : resource?.list;
  const allowed = can(user, op) && (!scoped || !!warehouse);
  const [manual, setManual] = useState(!allowed);
  const [draft, setDraft] = useState(String(value ?? ''));
  const [invalid, setInvalid] = useState(false);
  const [text, setText] = useState('');
  const [query, setQuery] = useState({ term: '', page: 1 });
  const input = useRef<HTMLInputElement>(null);
  const optionsBox = useRef<HTMLDivElement>(null);
  const { term, page } = query;
  const pending = text.trim() !== term;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setQuery({ term: text.trim(), page: 1 }), resource?.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [text, pending, resource?.search]);
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, [manual]);
  useEffect(() => { optionsBox.current?.scrollTo(0, 0); }, [page, term]);
  const params = {
    ...(resource?.page ? { page, page_size: 24 } : {}),
    ...(resource?.search && term ? { search: latin(term) } : {}),
  };
  const data = useData(allowed && !manual ? { op, id: scoped ? warehouse : undefined, params } : undefined);
  const { rows, more, valid } = collection(data.data);
  const options = rows.filter((r) => key(r, source) != null && (resource?.search || !term ||
    searchKey([title(r), r.code, r.phone_number, key(r, source)].join(' ')).includes(searchKey(term))));
  const name = field.label || label(field.key);
  const pageOnly = resource?.page && !resource.search;
  function updateDraft(next: string) {
    setDraft(next);
    setInvalid(false);
  }
  function accept() {
    const next = code ? draft.trim() : positiveId(draft);
    if (!next) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    choose(String(next));
  }
  return (
    <Panel title={`انتخاب ${name}`} icon={manual ? PenLine : Search} small onClose={close}>
      <div className="sheet-form selection">
        {manual ? (
          <div className="sheet-content">
            <label className="field" onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); accept(); }
            }}>
              <span>{code ? 'کد مجوز' : `شناسهٔ ${name}`}</span>
              {code ? (
                <input ref={input} data-initial-focus autoComplete="off" dir="ltr" value={draft}
                  aria-invalid={invalid} onChange={(e) => updateDraft(e.target.value)} />
              ) : (
                <DigitInput ref={input} data-initial-focus autoComplete="off" dir="ltr" value={draft}
                  inputMode="numeric" aria-invalid={invalid} onValue={updateDraft} />
              )}
              {invalid && <small role="alert" className="field-error">
                {code ? 'کد مجوز را وارد کنید.' : 'شناسه باید عدد صحیح و بزرگ‌تر از صفر باشد.'}
              </small>}
            </label>
          </div>
        ) : (
          <div className="selection-list">
            <div className="find-input">
              <Search size={18} aria-hidden />
              <DigitInput ref={input} data-initial-focus type="search" autoComplete="off" value={text}
                aria-label={`جست‌وجو در ${name}`} placeholder={pageOnly ? 'جست‌وجو در همین صفحه' : 'جست‌وجو…'}
                onValue={setText}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.preventDefault();
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    optionsBox.current?.querySelector('button')?.focus();
                  }
                }} />
            </div>
            <div ref={optionsBox} className="selection-options" aria-busy={pending || data.isFetching}>
              {pending || data.isPending ? <Loading /> : data.isError ? (
                <Problem error={data.error} retry={() => data.refetch()} />
              ) : !valid ? <p role="alert">نمایش فهرست ممکن نیست. شناسه را وارد کنید.</p>
                : !options.length ? <p role="status" className="muted">
                  {pageOnly ? 'در این صفحه موردی پیدا نشد.' : 'موردی پیدا نشد.'}
                </p> : options.map((row, i) => {
                  const id = String(key(row, source));
                  const selected = id === String(value);
                  return (
                    <button key={id + '-' + i} type="button" aria-pressed={selected}
                      onClick={() => choose(id, title(row))}>
                      <span><bdi>{title(row)}</bdi> <small><bdi dir="ltr">{identifier(id, code)}</bdi></small></span>
                      {row.price != null && <small>{money(String(row.price))}</small>}
                      {selected && <Check size={18} aria-hidden />}
                    </button>
                  );
                })}
            </div>
            {resource?.page && (
              <div className="row selection-pager">
                <button type="button" className="icon" aria-label="صفحه قبل" disabled={page === 1 || pending}
                  onClick={() => setQuery({ term, page: page - 1 })}><ChevronRight size={18} /></button>
                <small aria-live="polite">صفحه {digits(page)}</small>
                <button type="button" className="icon" aria-label="صفحه بعد" disabled={!more || pending}
                  onClick={() => setQuery({ term, page: page + 1 })}><ChevronLeft size={18} /></button>
              </div>
            )}
          </div>
        )}
        <div className="sheet-actions actions">
          {manual && <button className="btn primary" type="button" onClick={accept}>انتخاب</button>}
          {allowed && <button type="button" className="btn subtle" onClick={() => setManual(!manual)}>
            {manual ? <><List size={16} />نمایش فهرست</> : <><PenLine size={16} />{code ? 'ورود کد' : 'ورود شناسه'}</>}
          </button>}
          {!field.required && value != null && value !== '' && (
            <button type="button" className="btn danger-text" onClick={() => choose('')}>
              <X size={16} />پاک کردن انتخاب
            </button>
          )}
        </div>
      </div>
    </Panel>
  );
}

export default function Lookup({ field, value, onChange, warehouse, selectedTitle, id, describedBy, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<{ id: string; name?: string }>();
  const name = field.label || label(field.key);
  const blocked = field.source === 'salesProducts' && !warehouse;
  const picked = value != null && value !== '';
  const selected = selectedTitle ?? (last?.id === String(value) ? last.name : '');
  const display = blocked ? 'ابتدا انبار را انتخاب کنید' : picked
    ? (selected ? selected + ' · ' : '') + identifier(value, field.source === 'permissions') : 'انتخاب کنید';
  return (
    <div className="lookup">
      <button id={id} className="input-like row" type="button" disabled={blocked}
        aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid} aria-describedby={describedBy}
        aria-label={`${name}${field.required ? '، الزامی' : ''}، ${display}`} onClick={() => setOpen(true)}>
        <span className={picked ? '' : 'muted'}>{display}</span><ChevronDown size={17} aria-hidden />
      </button>
      {open && !blocked && <Picker field={field} value={value} warehouse={warehouse} close={() => setOpen(false)}
        choose={(id, name) => {
          setLast({ id, name });
          onChange(id, name);
          setOpen(false);
        }} />}
    </div>
  );
}
