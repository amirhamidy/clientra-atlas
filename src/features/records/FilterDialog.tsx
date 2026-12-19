import { useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import type { Params, Row } from '@/shared/model';
import { Panel } from '@/shared/ui';
import type { Field } from '../catalog/schema';
import { FormField } from './Fields';
import { FieldError } from './serialize';
import { validateFilters } from './filters';

type Props = {
  title: string;
  fields: Field[];
  filters: Params;
  titles: Record<string, string>;
  apply: (filters: Params, titles: Record<string, string>) => void;
  close: () => void;
};

export default function FilterDialog({ title, fields, filters, titles, apply, close }: Props) {
  const [draft, setDraft] = useState<Row>(filters);
  const [names, setNames] = useState(titles);
  const [error, setError] = useState<FieldError>();
  function submit() {
    const result = validateFilters(fields, draft);
    if ('error' in result) {
      setError(new FieldError(result.path, result.error));
      return;
    }
    apply(result.params, names);
  }
  return (
    <Panel title={'فیلتر ' + title} icon={SlidersHorizontal} small={fields.length === 1} onClose={close}>
      <form noValidate className="sheet-form filter-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <div className="sheet-content">
          <div className="fields">
            {fields.map((field) => {
              const { key } = field;
              return (
                <FormField key={key} path={key} field={field} filter full={fields.length === 1}
                  value={draft[key]} selectedTitle={names[key]} error={error}
                  onChange={(value, name) => {
                    setDraft({ ...draft, [key]: value });
                    if (field.kind === 'lookup') setNames({ ...names, [key]: name || '' });
                    setError(undefined);
                  }} />
              );
            })}
          </div>
        </div>
        <div className="sheet-actions">
          <div className="actions">
            <button className="btn primary" type="submit"><Check size={18} />نمایش نتیجه</button>
            <button className="btn subtle" type="button" onClick={close}>انصراف</button>
            <button className="btn plain" type="button" onClick={() => apply({}, {})}>حذف همه فیلترها</button>
          </div>
        </div>
      </form>
    </Panel>
  );
}
