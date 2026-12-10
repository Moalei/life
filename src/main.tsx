import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/fraunces/full.css'
import '@fontsource-variable/fraunces/full-italic.css'
import '@fontsource-variable/instrument-sans/index.css'
import '@fontsource/caveat/500.css'
import '@fontsource/caveat/700.css'
import { preloadData } from './lib/persist'
import { isComputerApp, isDesktop, isMac, isMobileApp } from './lib/platform'
import './styles.css'
import './styles-pages.css'

// The desktop app reads its data file first, so the store starts with the user's data already in place.
async function start() {
  // The desktop app draws its own title bar (on a Mac, around the system's window buttons)
  if (isComputerApp) document.documentElement.classList.add('has-titlebar', isMac ? 'tb-mac' : 'tb-own')
  if (isMobileApp) document.documentElement.classList.add('mobile-app')
  await preloadData()
  const { default: App } = await import('./App')
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
void start()

// Offline support / installable app (web production builds only)
if ('serviceWorker' in navigator && import.meta.env.PROD && !isDesktop) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}
