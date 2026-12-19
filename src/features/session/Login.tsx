import { useRef, useState, type FormEvent } from 'react';
import {
  Building2,
  Eye,
  EyeOff,
  LoaderCircle,
  Check,
  MoveLeft,
  ArrowRight,
  UserRound,
  LockKeyhole,
} from 'lucide-react';
import { Logo, Problem, useWait, ThemeButton } from '@/shared/ui';
import type { Identity } from '@/shared/model';
export default function Login({
  user,
  change,
}: {
  user: Identity | null;
  change: (command: string, body?: unknown) => Promise<void>;
}) {
  const [show, toggle] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>();
  const lock = useRef(false),
    wait = useWait(error);
  async function run(command: string, data?: unknown) {
    if (lock.current || wait) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await change(command, data);
    } catch (e) {
      setError(e as Error);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    void run(user ? 'employee' : 'organization', Object.fromEntries(data));
  }
  return (
    <main className="access">
      <header className="access-top row"><Logo /><ThemeButton /></header>
      <div className="login-card">
      <section className="entry">
        <div className="login-wrap">
          <div className="steps" aria-label={user ? 'مرحله دوم از دو مرحله' : 'مرحله اول از دو مرحله'}>
            <span className="selected">{user ? <Check size={17} /> : '۱'}</span> سازمان <i />
            <span className={user ? 'selected' : ''}>۲</span> کارمند
          </div>
          <h1>{user ? 'ورود کارمند' : 'ورود به کلاینترا'}</h1>
          {user ? (
            <div className="org-name">
              <Building2 size={18} />
              <bdi>{user.context.organization.name}</bdi>
            </div>
          ) : (
            <p>اول با نام کاربری و رمز سازمان وارد شوید.</p>
          )}
          <form onSubmit={submit} method="post">
            <label className="field">
              <span>نام کاربری {user ? 'کارمند' : 'سازمان'}</span>
              <div className="login-field">
                {user ? <UserRound size={19} /> : <Building2 size={19} />}
                <input
                name="username"
                dir="auto"
                autoComplete={user ? 'section-staff username' : 'section-org username'}
                required
                maxLength={200}
                autoCapitalize="none"
                spellCheck={false}
                placeholder={user ? 'نام کاربری خودتان' : 'نام کاربری سازمان'}
                />
              </div>
            </label>
            <div className="field">
              <label htmlFor="login-password">رمز عبور</label>
              <div className="login-field password">
                <LockKeyhole size={19} />
                <input
                  id="login-password"
                  type={show ? 'text' : 'password'}
                  name="password"
                  dir="ltr"
                  autoComplete={user ? 'section-staff current-password' : 'section-org current-password'}
                  maxLength={1024}
                  required
                />
                <button
                  type="button"
                  className="icon"
                  aria-label={show ? 'پنهان کردن رمز' : 'نمایش رمز'}
                  onClick={() => toggle(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <Problem error={error} />
            <button className="btn primary" disabled={busy || !!wait}>
              {busy ? 'کمی صبر کنید…' : user ? 'ورود' : 'ادامه'}
              {busy ? <LoaderCircle className="spin" size={18} /> : <MoveLeft size={21} />}
            </button>
            {user && (
              <button
                className="btn plain"
                type="button"
                disabled={busy || !!wait}
                onClick={() => run('logout')}
              >
                <ArrowRight size={16} />
                بازگشت به ورود سازمان
              </button>
            )}
          </form>
        </div>
      </section>
      <div className="cover" aria-hidden="true"><div className="store-art" /></div>
      </div>
    </main>
  );
}
