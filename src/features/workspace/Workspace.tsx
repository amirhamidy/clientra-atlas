import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient, useIsFetching } from '@tanstack/react-query';
import { Building2, LogOut, RefreshCw, Search } from 'lucide-react';
import { DraftStatus, DiscardDialog } from '@/shared/Draft';
import { can } from '@/shared/model';
import { useIdentity } from '@/shared/client';
import { Logo, Panel, Problem, ThemeButton } from '@/shared/ui';
import { catalog } from '../catalog';
import { resourceNames } from '../catalog/routes';
import { FindSection, MainMenu, MobileMenu } from './Navigation';

type Overlay = 'menu' | 'search' | 'logout' | null;

export default function Workspace({ children, logout }: { children: ReactNode; logout: () => Promise<void> }) {
  const user = useIdentity();
  const client = useQueryClient();
  const queryKey = ['data', user.scope];
  const fetching = useIsFetching({ queryKey });
  const pathname = usePathname();
  const router = useRouter();
  const [dirty, setDirty] = useState(false);
  const [destination, setDestination] = useState<string>();
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error>();
  const pages = resourceNames.filter((key) => can(user, catalog[key].list));
  const account = user.employee!.name || user.employee!.username;
  const organization = user.context.organization.name;

  function close() {
    setOverlay(null);
    setError(undefined);
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.code === 'KeyK' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        setOverlay('search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  async function leave() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await logout();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  // Next only calls onNavigate for same-tab client navigation, not modified clicks.
  function navigate(href: string) {
    return (event: { preventDefault: () => void }) => {
      close();
      if (!dirty) return;
      event.preventDefault();
      if (href !== pathname) setDestination(href);
    };
  }
  const menu = <MainMenu key={pathname} pathname={pathname} pages={pages} navigate={navigate} />;
  const accountButton = (
    <button className="account" onClick={() => setOverlay('logout')} aria-haspopup="dialog">
      <span className="avatar" aria-hidden="true">{Array.from(account)[0]}</span>
      <span><bdi>{account}</bdi><small>خروج از حساب</small></span>
      <LogOut size={19} />
    </button>
  );
  return (
    <div className="workspace">
      <button className="skip" onClick={() => document.getElementById('content')?.focus()}>
        رفتن به محتوای اصلی
      </button>
      <aside className="sidebar">
        <Link className="brand" href="/" onNavigate={navigate('/')}><Logo /></Link>
        {menu}
        {accountButton}
      </aside>
      <div className="stage">
        <header className="top row">
          <div className="org-name">
            <Building2 size={21} />
            <bdi title={organization}>{organization}</bdi>
          </div>
          <div className="actions">
            <button className="jump" aria-label="جست‌وجو در منو" aria-haspopup="dialog"
              aria-keyshortcuts="Control+k Meta+k" onClick={() => setOverlay('search')}>
              <Search size={20} /><span>جست‌وجو در منو</span><kbd dir="ltr">Ctrl K</kbd>
            </button>
            <button className="icon" title="به‌روزرسانی اطلاعات" aria-label="به‌روزرسانی اطلاعات"
              onClick={() => client.invalidateQueries({ queryKey })} disabled={!!fetching}>
              <RefreshCw size={19} className={fetching ? 'spin' : ''} />
            </button>
            <ThemeButton />
          </div>
        </header>
        <main id="content" tabIndex={-1}>
          <DraftStatus.Provider value={setDirty}>{children}</DraftStatus.Provider>
        </main>
      </div>
      <MobileMenu pathname={pathname} pages={pages} navigate={navigate} open={() => setOverlay('menu')} />
      {destination && <DiscardDialog stay={() => setDestination(undefined)} leave={() => {
        setDestination(undefined);
        router.push(destination);
      }} />}
      {overlay === 'menu' && (
        <Panel small title="منوی اصلی" onClose={close}>
          {menu}
          {accountButton}
        </Panel>
      )}
      {overlay === 'search' && <FindSection pages={pages} user={user} navigate={navigate} close={close} />}
      {overlay === 'logout' && (
        <Panel small title="از حساب خارج می‌شوید؟" eyebrow={account} locked={busy} onClose={close}>
          <div className="sheet-content">
            {dirty && <p className="notice">با خروج از حساب، تغییرات ذخیره‌نشدهٔ فرم از بین می‌رود.</p>}
            <p>برای ورود دوباره، مشخصات سازمان «<bdi>{organization}</bdi>» و حساب خودتان را وارد کنید.</p>
            <Problem error={error} />
            <div className="actions">
              <button className="btn subtle" disabled={busy} onClick={close}>انصراف</button>
              <button className="btn destructive" disabled={busy} onClick={leave}>
                <LogOut size={18} />{busy ? 'در حال خروج…' : 'خروج از حساب'}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
