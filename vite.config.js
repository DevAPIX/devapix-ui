import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const apiProxyConfig = {
  target: 'http://localhost:8080',
  changeOrigin: true,
  bypass: (req, res, options) => {
    if (req.headers.accept?.includes('text/html')) {
      return '/index.html';
    }
  }
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    proxy: {
      '/auth': apiProxyConfig,
      '/api-catalog': apiProxyConfig,
      '/subscriptions': apiProxyConfig,
      '/usage': apiProxyConfig,
      '/sandbox': apiProxyConfig,
    },
  },
})
