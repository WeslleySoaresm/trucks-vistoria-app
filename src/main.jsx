import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import './inspection.css'
import './permissions.css'
import './checklist-analytics.css'
import App from './App.jsx'
import { configureNativeApp } from './utils/mobileRuntime'
import { supabaseConfiguracaoAusente } from './supabaseClient'
import ThemeToggle from './components/ThemeToggle'
import { aplicarTema } from './utils/theme'

configureNativeApp()
aplicarTema(
  localStorage.getItem('checkfrota:theme')
  || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeToggle />
    {supabaseConfiguracaoAusente ? (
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
    ) : (
      <App />
    )}
  </StrictMode>,
)
