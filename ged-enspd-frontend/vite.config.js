import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Proxy : en phase d'intégration, les appels /api sont transférés au serveur
// Django lancé en local sur le port 8000 (VITE_USE_MOCK=false dans .env).
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    globals: true,
    css: true,
    // Les tests unitaires s'exécutent toujours contre le serveur simulé,
    // indépendamment du .env (qui peut pointer vers l'API Django réelle).
    env: { VITE_USE_MOCK: 'true' },
  },
})
