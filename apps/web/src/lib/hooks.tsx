import type { Me } from '@mindset/shared';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, ApiFailure } from './api.ts';

export function useApi<T>(path: string | null) {
  return useQuery<T, ApiFailure>({ queryKey: [path], queryFn: () => api.get<T>(path!), enabled: path !== null });
}

/** Null while signed out. */
export const useMe = () =>
  useQuery<Me | null, ApiFailure>({
    queryKey: ['/auth/me'], staleTime: 60_000, refetchInterval: 60_000,
    queryFn: () => api.get<Me>('/auth/me').catch((e: ApiFailure) => { if (e.status === 401) return null; throw e; }),
  });
const MeContext = createContext<Me | null>(null);
export const MeProvider = MeContext.Provider;
export const useUser = () => useContext(MeContext)!;

/** Runs a write, refreshes what is on screen, and reports the outcome. */
export function useAct<A = void, R = unknown>(fn: (arg: A) => Promise<R>, opts: { done?: string; onDone?: (result: R, arg: A) => void } = {}) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation<R, ApiFailure, A>({
    mutationFn: fn,
    onSuccess: (result, arg) => {
      void client.invalidateQueries();
      if (opts.done) toast(opts.done);
      opts.onDone?.(result, arg);
    },
    onError: (e) => toast(e.message, true),
  });
}

type Toast = (text: string, bad?: boolean) => void;
const ToastContext = createContext<Toast>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; text: string; bad?: boolean }[]>([]);
  const push = useCallback<Toast>((text, bad) => {
    const id = Math.random();
    setItems((s) => [...s.slice(-2), { id, text, bad }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), bad ? 6000 : 3200);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toasts" role="status">{items.map((t) => <div key={t.id} className={`toast${t.bad ? ' bad' : ''}`}>{t.text}</div>)}</div>
    </ToastContext.Provider>
  );
}

export function useTitle(title: string) {
  useEffect(() => { document.title = `${title} | MINDSET`; }, [title]);
}
export function useTick(ms: number, on = true) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms, on]);
}

/** Switches who is signed in and drops everything the previous person had loaded. */
export function setSession(client: QueryClient, me: Me | null) {
  void client.cancelQueries();
  // The '/auth/me' query itself must survive, because the app is subscribed to it.
  client.removeQueries({ predicate: (q) => q.queryKey[0] !== '/auth/me' });
  client.setQueryData(['/auth/me'], me);
}
