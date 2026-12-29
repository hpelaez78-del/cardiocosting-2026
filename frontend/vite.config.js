import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxy = {
    '/api': {
      target: env.VITE_API_PROXY || 'http://127.0.0.1:5000',
      changeOrigin: true,
    },
  }

  return {
    plugins: [react()],
    server: {
      host: env.VITE_HOST || '127.0.0.1',
      port: 5175,
      strictPort: false,
      proxy: apiProxy,
    },
    preview: {
      host: env.VITE_HOST || '127.0.0.1',
      port: 4173,
      strictPort: false,
      proxy: apiProxy,
    },
  }
})
