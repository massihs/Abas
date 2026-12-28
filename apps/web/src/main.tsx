import '@fontsource-variable/estedad';
import '@fontsource-variable/noto-nastaliq-urdu';
import './styles/base.css';
import './styles/app.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './app.tsx';
import type { ApiFailure } from './lib/api.ts';
import { setSession, ToastProvider } from './lib/hooks.tsx';

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (n, e) => n < 2 && ((e as ApiFailure).status === 0 || (e as ApiFailure).status >= 500) } },
});
window.addEventListener('mindset:signed-out', () => setSession(client, null));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}><BrowserRouter basename={import.meta.env.BASE_URL}><ToastProvider><App /></ToastProvider></BrowserRouter></QueryClientProvider>
  </StrictMode>,
);
