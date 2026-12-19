import { useEffect, useState, useRef, type FormEvent, type ComponentProps } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardCheck, FilePenLine, LoaderCircle, ChevronRight, TriangleAlert, CircleCheck } from 'lucide-react';
import { send, ApiError, useIdentity } from '@/shared/client';
import { Problem, useWait, Panel } from '@/shared/ui';
import { DiscardDialog, useDraftWarning } from '@/shared/Draft';
import { record, type Row } from '@/shared/model';
import { digits } from '@/shared/locale';
import { type Action } from '../catalog/schema';
import Fields, { inputError } from './Fields';
import { FieldError, initial, lookupTitles, payload } from './serialize';
import Review from './Review';
import { Facts } from './Value';

function EditorFrame({ inline, ...panel }: ComponentProps<typeof Panel> & { inline: boolean }) {
  if (!inline) return <Panel {...panel} />;
  return (
    <section className="record-form entry-anim">
      <header className="page-head row">
        <div>
          <span className="form-context">{panel.eyebrow}</span>
          <h1>{panel.title}</h1>
        </div>
        <button type="button" className="btn subtle" onClick={panel.onClose} disabled={panel.locked}>
          <ChevronRight size={16} /> بازگشت
        </button>
      </header>
      <div className="form-card">{panel.children}</div>
    </section>
  );
}

export default function Editor({
  inline = false,
  action,
  row: source = {},
  id,
  close,
  done,
  context,
}: {
  inline?: boolean;
  action: Action;
  row?: Row;
  id?: number;
  close: () => void;
  done: () => void;
  context: string;
}) {
  const { fields = [], confirm, title, op, danger } = action;
  // Keep the reviewed record and the PATCH baseline stable during background refetches.
  const [row] = useState(source);
  const [seeded] = useState(() => ({ ...row, ...action.seed?.(row) }));
  const [original] = useState(() => initial(fields, seeded));
  const [state, setState] = useState(original);
  const [titles, setTitles] = useState(() => lookupTitles(fields, seeded));
  const [review, setReview] = useState<Row>();
  const [discard, setDiscard] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>();
  const [result, setResult] = useState<Row>();
  const wait = useWait(error),
    lock = useRef(false),
    user = useIdentity(),
    client = useQueryClient();
  const uncertain =
    error instanceof ApiError && (!error.status || error.status >= 500 || error.status === 409);
  const identifier = row.name || row.full_name || row.product_name || row.menu_item_name;
  const caption = [context, id ? '#' + digits(id) : '', identifier ? digits(identifier) : String(row.username || row.code || '')]
    .filter(Boolean)
    .join(' · ');
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result || (error && !(error instanceof FieldError))) {
      feedback.current?.focus({ preventScroll: true });
      feedback.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [result, error]);
  const dirty = !result && (JSON.stringify(original) !== JSON.stringify(state) ||
    Object.values(state).some((v) => v instanceof File));
  useDraftWarning(dirty, inline);
  function exit() {
    if (lock.current || review || discard) return;
    if (dirty) setDiscard(true);
    else close();
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current || review || discard || wait || uncertain || result) return;
    setError(undefined);
    // Actions without inputs (e.g. deletion) are already confirmation dialogs.
    if (!fields.length) {
      void save();
      return;
    }
    try {
      const invalid = inputError(e.currentTarget);
      if (invalid) throw invalid;
      setReview(payload(action, state, row, original));
    } catch (e) {
      setError(e as Error);
    }
  }
  async function save(body?: Row) {
    if (lock.current || wait || uncertain || result || (fields.length && !body)) return;
    lock.current = true;
    setBusy(true);
    try {
      const response = await send(
        user.scope,
        { op, id, code: typeof row.code === 'string' ? row.code : undefined, body },
        action.multipart,
      );
      void client.invalidateQueries({ queryKey: ['data', user.scope] });
      setResult(record(response) ? response : {});
    } catch (e) {
      setError(e as Error);
    } finally {
      setReview(undefined);
      lock.current = false;
      setBusy(false);
    }
  }
  const partial =
    result && ['failed', 'partial', 'pending'].includes(String(result.status)) && op.includes('/stock_');
  return (
    <EditorFrame
      inline={inline}
      title={result ? 'نتیجه درخواست' : title}
      eyebrow={caption}
      onClose={result ? done : exit}
      icon={result ? (partial ? TriangleAlert : CircleCheck) : danger ? TriangleAlert : fields.length ? FilePenLine : ClipboardCheck}
      danger={!result && danger}
      locked={busy}
    >
      {result ? (
        <div className="sheet-content">
          <div ref={feedback} tabIndex={-1} role="status" className={partial ? 'notice' : 'success'}>
            {!partial && <CircleCheck size={19} aria-hidden />}
            {partial ? 'پاسخ دریافت شد؛ وضعیت هر ردیف را بررسی کنید.' : 'درخواست با موفقیت انجام شد.'}
          </div>
          <Facts row={result} />
          <button className="btn primary" onClick={done}>
            بازگشت به فهرست
          </button>
        </div>
      ) : (
        <form method="post" noValidate onSubmit={submit} className="sheet-form editor-form">
          <div className="sheet-content">
            {action.hint && <p className="notice">{action.hint}</p>}
            {fields.length ? (
              <fieldset disabled={busy || uncertain}>
                {fields.some((f) => f.required) && <p className="required-help">پر کردن موارد ستاره‌دار الزامی است.</p>}
                <Fields fields={fields} state={state} titles={titles}
                  remember={(key, name) => setTitles((prev) => ({ ...prev, [key]: name }))}
                  error={error instanceof FieldError ? error : undefined}
                  change={(next) => {
                    setState(next);
                    if (!wait && !uncertain) setError(undefined);
                  }} />
              </fieldset>
            ) : (
              <>
                {confirm && <p className={danger ? 'problem' : 'notice'}>{confirm}</p>}
                <Facts row={row} />
              </>
            )}
          </div>
          <div className="sheet-actions">
            {error && !(error instanceof FieldError) && (
              <div ref={feedback} tabIndex={-1}><Problem error={error} /></div>
            )}
            {uncertain && (
              <p className="notice">نتیجه قطعی نیست. پیش از ارسال دوباره، وضعیت را از فهرست بررسی کنید.</p>
            )}
            <div className="actions">
              {uncertain ? (
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    void client.invalidateQueries({ queryKey: ['data', user.scope] });
                    done();
                  }}
                >
                  بازگشت و به‌روزرسانی
                </button>
              ) : (
                <button
                  type="submit"
                  className={'btn ' + (danger ? 'destructive' : 'primary')}
                  aria-haspopup={fields.length ? 'dialog' : undefined}
                  disabled={busy || !!wait}
                >
                  {busy ? <LoaderCircle className="spin" size={18} /> : fields.length ? <ClipboardCheck size={18} /> : <Check size={18} />}
                  {busy ? 'در حال ثبت…' : fields.length ? 'بررسی و ادامه' : title}
                </button>
              )}
              <button type="button" className="btn subtle" disabled={busy} onClick={exit}>
                انصراف
              </button>
            </div>
          </div>
        </form>
      )}
      {review && (
        <Review action={action} row={row} caption={caption} body={review} titles={titles} busy={busy}
          back={() => { if (!lock.current) setReview(undefined); }}
          confirm={() => void save(review)} />
      )}
      {discard && <DiscardDialog stay={() => setDiscard(false)} leave={close} />}
    </EditorFrame>
  );
}
