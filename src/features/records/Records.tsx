'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Inbox } from 'lucide-react';
import { can, record, type Params, type Row } from '@/shared/model';
import { count, digits, label, latin } from '@/shared/locale';
import { useIdentity, collection, useData } from '@/shared/client';
import { Loading, Problem } from '@/shared/ui';
import { catalog, type ResourceName } from '../catalog';
import { createPath, hasCreatePage, routes } from '../catalog/routes';
import { lookup, type Action } from '../catalog/schema';
import { filterSuffix, positiveId, readFilters } from './filters';
import { searchRows, Value } from './Value';
import ListTools from './ListTools';
import RecordTable from './RecordTable';

const Lookup = dynamic(() => import('./Lookup'), { loading: Loading });
const Editor = dynamic(() => import('./Editor'), { loading: Loading });
const Details = dynamic(() => import('./Details'), { loading: Loading });
type Props = { name: ResourceName };

export default function Records({ name }: Props) {
  const user = useIdentity();
  if (!can(user, catalog[name].list)) {
    return (
      <div className="empty" role="alert">
        این بخش برای حساب شما در دسترس نیست.
        <Link className="btn primary" href="/">صفحه اصلی</Link>
      </div>
    );
  }
  return <RecordList key={name} name={name} />;
}

function RecordList({ name }: Props) {
  const r = catalog[name];
  const user = useIdentity();
  const routeQuery = useSearchParams();
  const filters = readFilters(r, routeQuery);
  const userId = r.needsUser ? positiveId(routeQuery.get('user')) : undefined;
  const [editor, setEditor] = useState<Action>();
  const [selected, select] = useState<Row>();
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const results = useRef<HTMLDivElement>(null);
  const ready = !r.needsUser || !!userId;
  const pageOnly = r.page && !r.search;
  useEffect(() => {
    if (!r.search || text.trim() === term) return;
    const timer = setTimeout(() => {
      setTerm(text.trim());
      setPage(1);
    }, 320);
    return () => clearTimeout(timer);
  }, [text, term, r.search]);
  const search = r.search ? term : text.trim();
  const params: Params = {
    ...filters,
    ...(r.page ? { page, page_size: size } : {}),
    ...(r.search && search ? { search: latin(search) } : {}),
  };
  const query = useData(ready ? { op: r.list, params, id: userId } : undefined);
  const summary = useData(r.summary && can(user, r.summary) ? {
    op: r.summary,
    params: name === 'availability' && filters.warehouse ? { warehouse: filters.warehouse } : {},
  } : undefined);
  const { rows, valid, total, more } = useMemo(() => collection(query.data), [query.data]);
  const matches = useMemo(() => r.search ? rows : searchRows(rows, r.columns, search),
    [r.search, r.columns, rows, search]);
  const current = r.page ? matches : matches.slice((page - 1) * size, page * size);
  const length = r.page ? total : matches.length;
  const pages = Math.max(1, Math.ceil(length / size));
  const filtered = !!search || !!Object.keys(filters).length;
  const pending = query.isFetching || text.trim() !== search;
  const first = (page - 1) * size + 1;
  const report = pageOnly && search
    ? `${count(current.length)} نتیجه در این صفحه از ${count(rows.length)} ردیف`
    : current.length && length > size
      ? `${count(first)} تا ${count(first + current.length - 1)} از ${count(length)} مورد`
      : `${count(length)} مورد`;
  function changePage(next: number) {
    setPage(next);
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: 'start' });
  }
  // Keep only allowlisted filters in the address, never free text or form data.
  function updateQuery(next: Params) {
    setPage(1);
    window.history.replaceState(null, '', routes[name] + filterSuffix(next));
  }
  function clear() {
    updateQuery(userId ? { user: userId } : {});
    setText('');
    setTerm('');
  }
  const close = () => setEditor(undefined);
  return (
    <section className="records entry-anim">
      <header className="page-head row">
        <h1><r.icon size={24} aria-hidden="true" />{r.title}</h1>
        <div className="actions">
          {r.extra?.map((a) => can(user, a.op) && (
            <button key={a.op} className="btn subtle" onClick={() => setEditor(a)}>{a.title}</button>
          ))}
          {r.create && can(user, r.create.op) && (hasCreatePage(name) ? (
            <Link className="btn primary" href={createPath(name) + filterSuffix(filters)} prefetch={false}>
              <Plus size={18} />{r.create.title}
            </Link>
          ) : (
            <button className="btn primary" disabled={!ready} onClick={() => setEditor(r.create)}>
              <Plus size={18} />{r.create.title}
            </button>
          ))}
        </div>
      </header>
      {r.needsUser && (
        <div className="choose-user">
          <strong>انتخاب کاربر</strong>
          <Lookup field={lookup('user', 'users', false)} value={userId} onChange={(v) => {
            const id = positiveId(v);
            setText('');
            updateQuery(id ? { user: id } : {});
          }} />
        </div>
      )}
      {record(summary.data) && (
        <section className="list-summary" aria-label="خلاصه وضعیت">
          <h2>{name === 'alerts' ? 'همه هشدارها' : filters.warehouse ? 'وضعیت انبار انتخابی' : 'وضعیت همه انبارها'}</h2>
          {Object.entries(summary.data).map(([key, value]) => (
            <div key={key}><small>{label(key)}</small><strong><Value field={key} value={value} /></strong></div>
          ))}
        </section>
      )}
      {summary.isError && <Problem error={summary.error} retry={() => summary.refetch()} />}
      {!ready ? (
        <div className="empty"><r.icon size={28} />برای دیدن دسترسی‌ها، یک کاربر انتخاب کنید.</div>
      ) : (
        <div className="list-card" ref={results} tabIndex={-1} aria-label={r.title} role="region">
          <ListTools resource={r} filters={filters} change={updateQuery} text={text} setText={(next) => {
            setText(next);
            if (!pageOnly && !r.search) setPage(1);
          }} />
          <div className="result-bar row">
            <span role="status" aria-atomic="true">{pending ? 'در حال دریافت…' : valid ? report : ''}</span>
            <button className="btn plain" disabled={query.isFetching || summary.isFetching} onClick={() => {
              void query.refetch();
              if (r.summary && can(user, r.summary)) void summary.refetch();
            }}><RefreshCw size={16} className={query.isFetching ? 'spin' : ''} />به‌روزرسانی</button>
          </div>
          {query.isPending ? <Loading /> : query.isError || !valid ? (
            <div className="list-failure">
              {query.isError ? <Problem error={query.error} retry={() => query.refetch()} />
                : <div className="notice">نمایش این فهرست ممکن نیست. دوباره تلاش کنید.</div>}
              {page > 1 && <button className="btn subtle" onClick={() => changePage(1)}>صفحه اول</button>}
            </div>
          ) : (
            <>
              {current.length ? (
                <RecordTable name={name} rows={current} select={select} />
              ) : (
                <div className="empty" role="status">
                  <Inbox size={32} />
                  <strong>{pageOnly && search ? 'در این صفحه نتیجه‌ای پیدا نشد.' : filtered ? 'نتیجه‌ای پیدا نشد.' : 'موردی برای نمایش نیست.'}</strong>
                  {filtered && <button className="btn subtle" onClick={clear}>پاک کردن جست‌وجو و فیلترها</button>}
                </div>
              )}
              {(page > 1 || more || length > 10) && (
                <nav className="list-pager row" aria-label="صفحه‌بندی">
                  <label>تعداد در صفحه
                    <select value={size} onChange={(e) => { setSize(Number(e.target.value)); changePage(1); }}>
                      {[10, 20, 50].map((n) => <option value={n} key={n}>{digits(n)}</option>)}
                    </select>
                  </label>
                  <div className="actions">
                    <button className="btn subtle" disabled={pending || page === 1} onClick={() => changePage(page - 1)}>
                      <ChevronRight size={17} />قبلی
                    </button>
                    <span aria-current="page">صفحه {digits(page)}{pages >= page && ` از ${digits(pages)}`}</span>
                    <button className="btn subtle" disabled={pending || (r.page ? !more : page >= pages)} onClick={() => changePage(page + 1)}>
                      بعدی<ChevronLeft size={17} />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      )}
      {editor && <Editor action={editor} id={userId} close={close} done={close} context={r.title} />}
      {selected && <Details name={name} row={selected} userId={userId} warehouse={Number(filters.warehouse)} close={() => select(undefined)} />}
    </section>
  );
}
