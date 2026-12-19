import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronLeft, ClipboardList, PackageOpen } from 'lucide-react';
import { collection, useData, useIdentity } from '@/shared/client';
import { dateText } from '@/shared/calendar';
import { count, digits } from '@/shared/locale';
import { can, record, type Message, type Row } from '@/shared/model';
import { Loading, More, Problem } from '@/shared/ui';
import { catalog } from '../catalog';
import { routes, shortcuts } from '../catalog/routes';
import { Value } from '../records/Value';

const Details = dynamic(() => import('../records/Details'), { loading: Loading });
const incomplete = new Error('اطلاعات کامل نرسید. دوباره تلاش کنید.');
function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

const cards = [
  {
    key: 'carts', title: 'سبدهای در انتظار', field: 'count',
    message: { op: catalog.carts.list, params: { page: 1, page_size: 1, status: 'pending' } },
  },
  {
    key: 'stocks', title: 'کالاهای رو به اتمام', field: 'count',
    message: { op: catalog.stocks.list, params: { page: 1, page_size: 1, low_stock: true } },
  },
  {
    key: 'alerts', title: 'هشدارهای فعال انبار', field: 'active_count',
    message: { op: catalog.alerts.summary! },
  },
] as const satisfies readonly {
  key: keyof typeof shortcuts; title: string; field: string; message: Message;
}[];

function Metric({ card }: { card: (typeof cards)[number] }) {
  const query = useData(card.message);
  const Icon = catalog[card.key].icon;
  // A single page of results does not tell us how many records there are.
  const value = record(query.data) ? query.data[card.field] : undefined;
  const error = query.error ?? (query.isSuccess && !isCount(value) ? incomplete : null);
  return (
    <div className={'metric metric-' + card.key}>
      <Link href={shortcuts[card.key]} prefetch={false}>
        <span className="metric-icon"><Icon size={23} /></span>
        <span className="metric-label">{card.title}</span>
        <strong aria-busy={query.isPending}>
          {query.isPending ? '…' : !error && isCount(value) ? count(value) : '—'}
        </strong>
        <ChevronLeft size={18} />
      </Link>
      {error && <Problem error={error} retry={() => query.refetch()} />}
    </div>
  );
}

export function Metrics() {
  const user = useIdentity();
  const visible = cards.filter(({ key, message }) => can(user, catalog[key].list) && can(user, message.op));
  if (!visible.length) return null;
  return (
    <section className="metrics" aria-label="موارد قابل پیگیری">
      {visible.map((card) => <Metric key={card.key} card={card} />)}
    </section>
  );
}

export function Orders() {
  const [selected, select] = useState<Row>();
  const query = useData({ op: catalog.orders.list, params: { page: 1, page_size: 5 } });
  const list = collection(query.data);
  return (
    <section className="recent">
      <header className="row">
        <h2>سفارش‌ها</h2>
        <Link href={routes.orders} aria-label="دیدن همه سفارش‌ها">دیدن همه <More /></Link>
      </header>
      {query.isPending ? <Loading /> : query.error || !list.valid ? (
        <Problem error={query.error ?? incomplete} retry={() => query.refetch()} />
      ) : !list.rows.length ? (
        <div className="empty"><ClipboardList />هنوز سفارشی ثبت نشده است.</div>
      ) : (
        <div className="order-list">
          {list.rows.slice(0, 5).map((row) => (
            <button key={String(row.id)} onClick={() => select(row)} aria-haspopup="dialog">
              <span className="order-label">
                <b>سفارش <bdi>{digits(row.id)}</bdi></b>
                {isCount(row.items_count) && <span>{count(row.items_count)} قلم</span>}
              </span>
              {typeof row.created_at === 'string' && (
                <time dateTime={row.created_at}>{dateText(row.created_at)}</time>
              )}
              <span className="order-state"><Value field="status" value={row.status} /></span>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {selected && <Details name="orders" row={selected} close={() => select(undefined)} />}
    </section>
  );
}

const groups = [
  ['available', 'موجود'], ['low', 'رو به اتمام'], ['out', 'ناموجود'], ['unknown', 'نامشخص'],
] as const;

export function Availability() {
  const query = useData({ op: catalog.availability.summary!, params: {} });
  const data = record(query.data) ? query.data : {};
  const items = groups.map(([key, title]) => ({ key, title, value: data[key] }));
  return (
    <section className="distribution">
      <header className="row">
        <h2>موجودی منوی فروش</h2>
        <Link href={routes.availability} aria-label="دیدن همه موجودی منوی فروش">دیدن همه <More /></Link>
      </header>
      {query.isPending ? <Loading /> : query.error || !isCount(data.total) || items.some((i) => !isCount(i.value)) ? (
        <Problem error={query.error ?? incomplete} retry={() => query.refetch()} />
      ) : data.total === 0 ? (
        <div className="empty"><PackageOpen />هنوز موجودی منو مشخص نیست.</div>
      ) : (
        <>
          <div className="stock-total">تعداد کل <strong>{count(data.total)}</strong></div>
          <div className="stock-strip" aria-hidden="true">
            {items.map(({ key, value }) => (
              <span className={key} key={key} style={{ flexGrow: Number(value) }} />
            ))}
          </div>
          {items.map(({ key, title, value }) => (
            <Link className="stock-link" key={key} prefetch={false} href={`${routes.availability}?status=${key}`}>
              <i className={key} />{title}<b>{count(Number(value))}</b><ChevronLeft size={17} />
            </Link>
          ))}
          {typeof data.last_computed_at === 'string' && (
            <small>آخرین به‌روزرسانی: <time dateTime={data.last_computed_at}>{dateText(data.last_computed_at)}</time></small>
          )}
        </>
      )}
    </section>
  );
}
