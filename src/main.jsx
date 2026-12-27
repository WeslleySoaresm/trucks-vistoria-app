import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './theme.css'
import './skeleton.css'
import './inspection.css'
import './permissions.css'
import './checklist-analytics.css'
import './operational-pages.css'
import './checkcar.css'
import './landing.css'
import './demo.css'
import AppRoutes from './AppRoutes.jsx'
import { configureNativeApp } from './utils/mobileRuntime'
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
    <AppRoutes />
  </StrictMode>,
)
