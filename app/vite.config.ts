import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The site is served as plain static files by Cloudflare Pages from the repo root,
// so the production build is written straight into the root (index.html + app-assets/).
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: './',
  publicDir: command === 'serve' ? '..' : false,   // dev needs the images at the repo root, or the opening scene is dropped
  server: { watch: { ignored: ['**/.claude/**', '**/graphify-out/**'] } },
  build: {
    outDir: '..',
    emptyOutDir: false,
    assetsDir: 'app-assets',
    chunkSizeWarningLimit: 2500,
    target: 'es2020',
  },
}))
