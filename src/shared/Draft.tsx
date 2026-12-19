import { createContext, useContext, useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Panel } from './ui';

// Only a flag leaves the editor. Form values stay in memory inside the form.
export const DraftStatus = createContext<((dirty: boolean) => void) | null>(null);

export function useDraftWarning(dirty: boolean, inline: boolean) {
  const report = useContext(DraftStatus);
  useEffect(() => {
    if (!dirty) return;
    if (inline) report?.(true);
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      if (inline) report?.(false);
    };
  }, [dirty, inline, report]);
}

export function DiscardDialog({ stay, leave }: { stay: () => void; leave: () => void }) {
  return (
    <Panel small title="بدون ذخیره خارج می‌شوید؟" icon={TriangleAlert} danger onClose={stay}>
      <div className="sheet-content">
        <p>اگر خارج شوید، تغییرات این فرم از بین می‌رود.</p>
        <div className="actions">
          <button type="button" className="btn subtle" data-initial-focus onClick={stay}>بازگشت به فرم</button>
          <button type="button" className="btn destructive" onClick={leave}>خروج بدون ذخیره</button>
        </div>
      </div>
    </Panel>
  );
}
