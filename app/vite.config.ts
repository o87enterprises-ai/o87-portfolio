import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served as plain static files by Cloudflare Pages from the repo root,
// so the production build is written straight into the root (index.html + app-assets/).
export default defineConfig({
  plugins: [react()],
  base: './',
  publicDir: false,
  build: {
    outDir: '..',
    emptyOutDir: false,
    assetsDir: 'app-assets',
    chunkSizeWarningLimit: 2500,
    target: 'es2020',
  },
})
