import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Check, Search, SlidersHorizontal, X } from 'lucide-react';
import { digits, label, translate } from '@/shared/locale';
import type { Params } from '@/shared/model';
import { DigitInput, Loading } from '@/shared/ui';
import type { Resource } from '../catalog/schema';
import { filterSuffix, filterText } from './filters';

const FilterDialog = dynamic(() => import('./FilterDialog'), { loading: Loading });

type Props = {
  resource: Resource;
  filters: Params;
  change: (filters: Params) => void;
  text: string;
  setText: (value: string) => void;
};

export default function ListTools({ resource, filters, change, text, setText }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [lookups, setLookups] = useState<Record<string, { id: Params[string]; title: string }>>({});
  const fields = resource.filters ?? [];
  const quick = fields.find((field) => field.key === 'status' || field.key === 'transaction_type');
  const count = Object.keys(filters).length;
  const chips = fields.filter((field) => filters[field.key] !== undefined && field !== quick);
  const pageOnly = resource.page && !resource.search;
  const placeholder = pageOnly ? 'جست‌وجو در همین صفحه' : `جست‌وجو در ${resource.title}`;
  const titles: Record<string, string> = {};
  for (const [key, item] of Object.entries(lookups)) {
    if (filters[key] === item.id) titles[key] = item.title;
  }
  function remove(key: string) {
    const next = { ...filters };
    delete next[key];
    change(next);
  }
  return (
    <div className="list-tools">
      <div className="list-controls">
        <div className="list-search" role="search" aria-label={resource.title}>
          <Search size={20} aria-hidden="true" />
          <DigitInput ref={input} type="search" value={text} placeholder={placeholder} aria-label={placeholder}
            autoComplete="off" onValue={setText} />
          {text && (
            <button className="icon" aria-label="پاک کردن جست‌وجو" onClick={() => {
              setText('');
              input.current?.focus();
            }}><X size={18} /></button>
          )}
        </div>
        {fields.length > 0 && (
          <button className={'btn subtle filter-trigger' + (count ? ' chosen' : '')}
            aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <SlidersHorizontal size={18} aria-hidden="true" />فیلتر
            {count > 0 && <span>{digits(count)}</span>}
          </button>
        )}
      </div>
      {pageOnly && <small>جست‌وجو فقط در ردیف‌های همین صفحه انجام می‌شود.</small>}
      {quick?.choices && (
        <div className="quick-filter" role="group" aria-label={label(quick.key)}>
          {['', ...quick.choices].map((value) => {
            const active = (filters[quick.key] ?? '') === value;
            return (
              <button key={value} aria-pressed={active} onClick={() => {
                if (value) change({ ...filters, [quick.key]: value });
                else remove(quick.key);
              }}>
                {active && <Check size={16} aria-hidden="true" />}
                {value ? translate(value) : quick.key === 'status' ? 'همه وضعیت‌ها' : 'همه تراکنش‌ها'}
              </button>
            );
          })}
        </div>
      )}
      {chips.length > 0 && (
        <div className="filter-chips" role="group" aria-label="فیلترهای فعال">
          {chips.map((field) => {
            const key = field.key;
            const caption = `${field.label || label(key)}: ${titles[key] || filterText(field, filters[key])}`;
            return (
              <button key={key} aria-label={`حذف فیلتر ${caption}`} onClick={() => remove(key)}>
                <span>{caption}</span><X size={16} aria-hidden="true" />
              </button>
            );
          })}
          {count > 1 && <button className="reset-filters" onClick={() => change({})}>حذف همه فیلترها</button>}
        </div>
      )}
      {open && (
        <FilterDialog key={filterSuffix(filters)} title={resource.title} fields={fields} filters={filters}
          titles={titles} close={() => setOpen(false)} apply={(next, names) => {
            const selected: typeof lookups = {};
            for (const [key, title] of Object.entries(names)) {
              if (title && next[key] !== undefined) selected[key] = { id: next[key], title };
            }
            setLookups(selected);
            change(next);
            setOpen(false);
          }} />
      )}
    </div>
  );
}
