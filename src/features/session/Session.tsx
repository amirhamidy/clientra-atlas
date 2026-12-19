'use client';
import { useEffect, useState, useCallback, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { legacyDestination } from '../catalog/routes';
import dynamic from 'next/dynamic';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { request, Current, ApiError } from '@/shared/client';
import { Logo, Loading, Problem } from '@/shared/ui';
import type { Identity } from '@/shared/model';
import Login from './Login';
const Workspace = dynamic(() => import('../workspace/Workspace'), { loading: Loading });
const channel = 'clientra:identity';
export default function Session({ children }: { children: ReactNode }) {
  const router = useRouter();
  useEffect(() => {
    const migrate = () => {
      if (window.location.pathname !== '/' || !window.location.hash) return;
      const destination = legacyDestination(window.location.hash);
      if (destination) router.replace(destination);
    };
    migrate();
    window.addEventListener('hashchange', migrate);
    return () => window.removeEventListener('hashchange', migrate);
  }, [router]);
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30000, gcTime: 180000, retry: false, refetchOnWindowFocus: false },
          mutations: { retry: false, gcTime: 0 },
        },
      }),
  );
  const [user, setUser] = useState<Identity | null | undefined>();
  const [error, setError] = useState<Error>();
  const reset = useCallback(() => {
    client.clear();
    setUser(undefined);
    setError(undefined);
  }, [client]);
  useEffect(() => {
    const controller = new AbortController();
    let lastRead = 0;
    const read = async () => {
      const version = ++lastRead;
      try {
        const value = await request<Identity | null>('state', '', {}, controller.signal);
        if (!controller.signal.aborted && version === lastRead) {
          if (user?.scope !== value?.scope) client.clear();
          setUser((old) => (old?.scope === value?.scope && old !== undefined ? old : value));
          setError(undefined);
        }
      } catch (e) {
        if (!controller.signal.aborted && version === lastRead) setError(e as Error);
      }
    };
    const changed = () => {
      lastRead++;
      reset();
      if (user === undefined) void read();
    };
    const expired = (e: Event) => {
      if ((e as CustomEvent).detail === user?.scope) changed();
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void read();
    };
    const bc = typeof BroadcastChannel === 'function' ? new BroadcastChannel(channel) : null;
    if (bc) bc.onmessage = changed;
    if (user === undefined) void read();
    const lifetime =
      user?.remainingMs != null ? setTimeout(changed, Math.max(1000, user.remainingMs + 500)) : undefined;
    const tick = setInterval(visible, 120000);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('clientra-expired', expired);
    return () => {
      controller.abort();
      bc?.close();
      clearTimeout(lifetime);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('clientra-expired', expired);
    };
  }, [user, reset, client]);
  async function change(command: string, payload?: unknown) {
    try {
      const value = await request<Identity | null>(command, user?.scope, payload);
      client.clear();
      setUser(value);
      setError(undefined);
      if (typeof BroadcastChannel === 'function') {
        const bc = new BroadcastChannel(channel);
        bc.postMessage('changed');
        bc.close();
      }
      if (!value) router.replace('/');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && user) {
        const current = await request<Identity | null>('state');
        if (user.scope !== current?.scope) {
          client.clear();
          setUser(current);
          return;
        }
      }
      throw e;
    }
  }
  if (user === undefined)
    return (
      <main className="splash">
        <Logo />
        {error ? <Problem error={error} retry={() => location.reload()} /> : <Loading />}
      </main>
    );
  if (!user?.employee) return <Login key={user?.scope ?? 'org'} user={user} change={change} />;
  return (
    <QueryClientProvider client={client}>
      <Current.Provider value={user}>
        <Workspace key={user.scope} logout={() => change('logout')}>
          {children}
        </Workspace>
      </Current.Provider>
    </QueryClientProvider>
  );
}
