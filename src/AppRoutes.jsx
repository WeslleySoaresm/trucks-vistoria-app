import { lazy, Suspense, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import DemoPage from './DemoPage';
import LandingPage from './LandingPage';
import { supabaseConfiguracaoAusente } from './supabaseClient';

const AppAutenticado = lazy(() => import('./App.jsx'));

function rotaAtual() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  if (Capacitor.isNativePlatform() && pathname === '/') return '/login';
  if (['/', '/login', '/demo', '/atualizar-senha'].includes(pathname)) return pathname;

  window.history.replaceState({}, '', '/');
  return '/';
}

function ConfiguracaoIncompleta() {
  return (
    <main className="app-config-error" role="alert">
      <h1>Configuração do app incompleta</h1>
      <p>
        O build não recebeu as variáveis <code>VITE_SUPABASE_URL</code> e
        <code>VITE_SUPABASE_ANON_KEY</code>, ou a URL informada não é válida.
      </p>
      <p>
        Crie o arquivo <code>.env</code>, execute <code>npm run mobile:sync</code>
        e abra o projeto nativo novamente.
      </p>
    </main>
  );
}

function CarregandoAplicacao() {
  return (
    <main className="route-loading" role="status" aria-live="polite">
      <span className="route-loading-spinner" />
      Abrindo CheckFrota...
    </main>
  );
}

export default function AppRoutes() {
  const [rota, setRota] = useState(rotaAtual);

  useEffect(() => {
    const atualizarRota = () => setRota(rotaAtual());
    window.addEventListener('popstate', atualizarRota);
    return () => window.removeEventListener('popstate', atualizarRota);
  }, []);

  if (rota === '/') return <LandingPage />;
  if (rota === '/demo') return <DemoPage />;

  if (supabaseConfiguracaoAusente) return <ConfiguracaoIncompleta />;

  return (
    <Suspense fallback={<CarregandoAplicacao />}>
      <AppAutenticado />
    </Suspense>
  );
}

