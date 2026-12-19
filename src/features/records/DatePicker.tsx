import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Eraser } from 'lucide-react';
import { DAY, dateText, isoDay, months, solarDate, solarMonth, todayInIran, validDay, weekday, weekdays } from '@/shared/calendar';
import { digits, label } from '@/shared/locale';
import { Panel } from '@/shared/ui';
import type { Props } from './Lookup';

const firstDay = Date.UTC(1000, 0, 1);
const lastDay = Date.UTC(9999, 11, 31);

type CalendarProps = {
  title: string;
  value: string;
  birth: boolean;
  clearable: boolean;
  close: () => void;
  choose: (value: string) => void;
};

function Calendar({ title, value, birth, clearable, close, choose }: CalendarProps) {
  const [today] = useState(todayInIran);
  const selected = validDay(value) ? Date.parse(value) : undefined;
  const limit = birth ? today : lastDay;
  // Moving the cursor (including changing the year) never commits a date.
  const [cursor, setCursor] = useState(Math.min(selected ?? today, limit));
  const active = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const { year, month, day } = solarDate(cursor);
  const { start, length, offset } = solarMonth(year, month);
  const current = solarDate(today);
  // Keep the common years close at hand without excluding older saved dates.
  const from = Math.max(solarDate(firstDay).year, Math.min(current.year - 130, year - 10));
  const to = birth ? current.year : Math.min(solarDate(lastDay).year, Math.max(current.year + 10, year + 5));
  useLayoutEffect(() => {
    if (focusDay.current) active.current?.focus();
    focusDay.current = false;
  }, [cursor]);

  function move(time: number, focus = false) {
    const next = Math.min(limit, Math.max(firstDay, time));
    if (next === cursor) return;
    focusDay.current = focus;
    setCursor(next);
  }
  function jump(y: number, m: number, focus = false) {
    const target = solarMonth(y, m);
    move(target.start + (Math.min(day, target.length) - 1) * DAY, focus);
  }
  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const steps: Record<string, number> = {
      ArrowRight: -1, ArrowLeft: 1, ArrowUp: -7, ArrowDown: 7,
      Home: -weekday(cursor), End: 6 - weekday(cursor),
    };
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      const step = event.key === 'PageUp' ? -1 : 1;
      if (event.shiftKey) jump(year + step, month, true);
      else jump(year, month + step, true);
    } else if (Object.hasOwn(steps, event.key)) move(cursor + steps[event.key] * DAY, true);
    else return;
    event.preventDefault();
  }

  return (
    <Panel small title={title} eyebrow="تقویم شمسی" icon={CalendarDays} onClose={close}>
      <div className="sheet-form solar-picker">
        <div className="sheet-content">
          <div className="solar-nav">
            <button type="button" className="icon soft" aria-label="ماه قبل" disabled={start <= firstDay}
              onClick={() => jump(year, month - 1)}><ChevronRight size={20} /></button>
            <select aria-label="ماه" value={month} onChange={(e) => jump(year, Number(e.target.value))}>
              {months.map((name, i) => <option key={name} value={i + 1}
                disabled={birth && year === current.year && i + 1 > current.month}>{name}</option>)}
            </select>
            <select aria-label="سال" value={year} onChange={(e) => jump(Number(e.target.value), month)}>
              {Array.from({ length: to - from + 1 }, (_, i) => (
                <option key={to - i} value={to - i}>{digits(to - i)}</option>
              ))}
            </select>
            <button type="button" className="icon soft" aria-label="ماه بعد" disabled={start + length * DAY > limit}
              onClick={() => jump(year, month + 1)}><ChevronLeft size={20} /></button>
          </div>
          <table className="solar-days" role="grid" aria-label={`${months[month - 1]} ${digits(year)}`}>
            <thead><tr>{weekdays.map((name) => (
              <th key={name} scope="col" aria-label={name}>{name[0]}</th>
            ))}</tr></thead>
            <tbody>{Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) => (
              <tr key={week}>{weekdays.map((name, column) => {
                const n = week * 7 + column - offset + 1;
                if (n < 1 || n > length) return <td key={name} />;
                const time = start + (n - 1) * DAY;
                const focused = cursor === time;
                return (
                  <td key={name} aria-selected={time === selected}>
                    <button type="button" ref={focused ? active : undefined} tabIndex={focused ? 0 : -1}
                      data-initial-focus={focused ? '' : undefined} disabled={time < firstDay || time > limit}
                      aria-current={time === today ? 'date' : undefined}
                      aria-label={`${name} ${digits(n)} ${months[month - 1]} ${digits(year)}`}
                      onKeyDown={navigate} onClick={() => choose(isoDay(time))}>
                      {digits(n)}
                    </button>
                  </td>
                );
              })}</tr>
            ))}</tbody>
          </table>
        </div>
        <div className="sheet-actions actions">
          <button type="button" className="btn primary" onClick={() => choose(isoDay(today))}>امروز</button>
          <button type="button" className="btn subtle" onClick={close}>انصراف</button>
          {clearable && value && <button type="button" className="btn danger-text" onClick={() => choose('')}>
            <Eraser size={16} />پاک کردن
          </button>}
        </div>
      </div>
    </Panel>
  );
}

export default function DatePicker({ field, value, onChange, id, invalid, describedBy }: Props) {
  const [open, setOpen] = useState(false);
  const name = field.label || label(field.key);
  const raw = String(value ?? '');
  const display = raw ? dateText(raw) : 'انتخاب تاریخ';
  return (
    <>
      <button type="button" id={id} className="row input-like solar-trigger" aria-haspopup="dialog"
        aria-expanded={open} aria-invalid={invalid} aria-describedby={describedBy}
        aria-label={`${name}${field.required ? '، الزامی' : ''}، ${display}`} onClick={() => setOpen(true)}>
        <span className={raw ? undefined : 'muted'}>{display}</span><CalendarDays size={19} aria-hidden />
      </button>
      {open && <Calendar title={name} value={raw} birth={field.key === 'birth_date'} clearable={!field.required}
        close={() => setOpen(false)} choose={(next) => { onChange(next); setOpen(false); }} />}
    </>
  );
}
