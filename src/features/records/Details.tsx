import Link from 'next/link';
import { useState } from 'react';
import { routes } from '../catalog/routes';
import { Trash2, PenLine, ArrowLeft } from 'lucide-react';
import { useData, useIdentity } from '@/shared/client';
import { can, record, type Row } from '@/shared/model';
import { digits } from '@/shared/locale';
import { Panel, Loading, Problem } from '@/shared/ui';
import { catalog } from '../catalog';
import type { Action } from '../catalog/schema';
import { Facts } from './Value';
import Editor from './Editor';
export default function Details({
  name,
  row,
  userId,
  warehouse,
  close,
}: {
  name: string;
  row: Row;
  userId?: number;
  warehouse?: number;
  close: () => void;
}) {
  const resource = catalog[name],
    user = useIdentity();
  const [action, setAction] = useState<Action>();
  const id = resource.needsUser ? userId : Number(row.id);
  const op = resource.detail;
  const detail = !!op && can(user, op) && !!id;
  const data = useData(
    detail ? { op, id, params: name === 'menu' && warehouse ? { warehouse } : undefined } : undefined,
  );
  const hasDetail = detail && record(data.data) && data.data.id === id;
  const full = hasDetail && record(data.data) ? { ...row, ...data.data } : row;
  const edit = resource.edit,
    replace = resource.replace,
    remove = resource.remove;
  const replacement: Action | undefined = edit && replace && hasDetail && can(user, replace.op)
    ? {
        op: replace.op,
        fields: replace.fields ?? edit.fields,
        multipart: edit.multipart,
        title: 'جایگزینی کامل',
        hint: 'برای تغییر چند فیلد از ویرایش عادی استفاده کنید. این فرم همهٔ مقادیر را دوباره می‌فرستد.',
        confirm: 'مقادیر فعلی این رکورد با اطلاعات فرم جایگزین شوند؟',
      }
    : undefined;
  const title = resource.title + (id ? ' · ' + digits(id) : '');
  if (action)
    return (
      <Editor
        action={action}
        row={full}
        id={id}
        context={resource.title}
        close={() => setAction(undefined)}
        done={close}
      />
    );
  const deletable = resource.needsUser ? row.is_active !== false : true;
  return (
    <Panel title={title} eyebrow="جزئیات" onClose={close}>
      <div className="sheet-form">
        <div className="sheet-content">
          {detail && data.isPending ? (
            <Loading />
          ) : detail && data.error ? (
            <Problem error={data.error} retry={() => data.refetch()} />
          ) : detail && !hasDetail ? (
            <p role="alert" className="notice">جزئیات دریافتی با رکورد انتخابی مطابقت ندارد.</p>
          ) : (
            <Facts row={full} />
          )}
        </div>
        {(!detail || (data.isSuccess && hasDetail && !data.isFetching)) && (
          <div className="sheet-actions actions">
            {edit && can(user, edit.op) && (!op || detail || name === 'stocks') && (
              <button className="btn primary" onClick={() => setAction(edit)}>
                <PenLine size={16} />
                {edit.title}
              </button>
            )}
            {replacement && (
              <button className="btn subtle" onClick={() => setAction(replacement)}>
                {replacement.title}
              </button>
            )}
            {resource.actions?.map(
              (a) =>
                can(user, a.op) &&
                (!a.op.startsWith('PUT ') || hasDetail) &&
                !(name === 'alerts' && full.status !== 'active') && (
                  <button className="btn subtle" key={a.op} onClick={() => setAction(a)}>
                    {a.title}
                  </button>
                ),
            )}
            {name === 'users' && can(user, catalog.grants.list) && (
              <Link href={`${routes.grants}?user=${id}`} className="btn subtle">
                مجوزها <ArrowLeft size={16} />
              </Link>
            )}
            {name === 'orders' && can(user, catalog.carts.list) && (
              <Link href={`${routes.carts}?order=${id}`} className="btn subtle">
                سبدهای این سفارش <ArrowLeft size={16} />
              </Link>
            )}
            {remove && can(user, remove) && deletable && (
              <button
                className="btn danger-text"
                onClick={() =>
                  setAction({
                    op: remove,
                    title: resource.needsUser ? 'لغو مجوز' : 'حذف',
                    danger: true,
                    confirm: resource.needsUser
                      ? 'مجوز از این کاربر گرفته شود؟'
                      : 'این مورد حذف شود؟ این تغییر ممکن است قابل بازگشت نباشد.',
                  })
                }
              >
                <Trash2 size={16} />
                {resource.needsUser ? 'لغو مجوز' : 'حذف'}
              </button>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
