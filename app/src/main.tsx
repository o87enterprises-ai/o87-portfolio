import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { isCoarse } from './config'
import { initScroll } from './lib/scroll'
import '@fontsource/vt323/latin-400.css'
import '@fontsource/press-start-2p/latin-400.css'
import './styles/app.css'

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}
if (!hasWebGL()) location.replace('classic.html')
else {
  if (isCoarse()) document.body.classList.add('coarse')
  initScroll()
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
}
