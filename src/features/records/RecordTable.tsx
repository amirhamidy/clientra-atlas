import { ChevronLeft } from 'lucide-react';
import { digits, label } from '@/shared/locale';
import type { Row } from '@/shared/model';
import { catalog, type ResourceName } from '../catalog';
import { Value } from './Value';

type Props = {
  name: ResourceName;
  rows: Row[];
  select: (row: Row) => void;
};

const photos = new Set(['avatar', 'image', 'cover_image']);
const numbers: Partial<Record<ResourceName, string>> = {
  orders: 'شماره سفارش', carts: 'شماره سبد', receipts: 'شماره رسید', issues: 'شماره حواله',
};

function heading(name: ResourceName, field: string) {
  if (field === 'id') return numbers[name] ?? label(field);
  if (field === 'order') return name === 'images' ? 'ترتیب نمایش' : 'شماره سفارش';
  if (field === 'is_active') return 'وضعیت فعالیت';
  if (field === 'menu_item') return 'شماره آیتم';
  if (field === 'performed_by') return 'شناسه ثبت‌کننده';
  return label(field);
}

export default function RecordTable({ name, rows, select }: Props) {
  const { columns, title } = catalog[name];
  const main = columns.includes('name') ? 'name' : columns.find((key) => !photos.has(key));
  const fields = columns.map((key) => ({ key, caption: heading(name, key) }));
  return (
    <div className="record-scroll" role="region" aria-label={`جدول ${title}`} tabIndex={0}>
      {/* Keep the same cells and controls when the table becomes cards on narrow screens. */}
      <table className="record-table" role="table" aria-label={title}>
        <thead role="rowgroup">
          <tr role="row">
            {fields.map(({ key, caption }) => (
              <th key={key} role="columnheader" scope="col">{caption}</th>
            ))}
            <th className="record-action" scope="col" role="columnheader">نمایش</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row, index) => {
            const identity = row.id ?? row.code ?? index + 1;
            return (
              <tr key={String(identity)} role="row" onClick={(event) => {
                // File links and text selection must not open a second dialog.
                if ((event.target as Element).closest('a, button') || window.getSelection()?.toString()) return;
                event.currentTarget.querySelector('button')?.focus({ preventScroll: true });
                select(row);
              }}>
                {fields.map(({ key, caption }) => (
                  <td key={key} role="cell" data-field={key}
                    className={key === main ? 'record-main' : photos.has(key) ? 'record-photo' : 'record-data'}>
                    <span className="cell-label" aria-hidden="true">{caption}</span>
                    <span className="cell-value"><Value field={key} value={row[key]} /></span>
                  </td>
                ))}
                <td className="record-action" role="cell">
                  <button type="button" className="btn plain" aria-haspopup="dialog"
                    aria-label={`جزئیات ${title}، ${digits(identity)}`} onClick={() => select(row)}>
                    جزئیات <ChevronLeft size={17} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
