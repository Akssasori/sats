import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // base relativo para facilitar deploy em subpastas (ex: Hostinger)
  base: './',
  server: {
    proxy: {
      // Proxy de desenvolvimento para o Yahoo Finance (Ibovespa).
      // O Yahoo não envia CORS; em produção isso é feito pelo api/b3.php.
      '/api/yahoo': {
        target: 'https://query1.finance.yahoo.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/yahoo/, ''),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; StackSats/1.0)',
        },
      },
    },
  },
})
