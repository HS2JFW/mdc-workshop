import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/socialeye/',
  plugins: [
    react(),
    {
      name: 'keep-root-shared-assets',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          return html
            .replaceAll('href="/socialeye/moral-center-logo.png"', 'href="/moral-center-logo.png"')
            .replaceAll('href="/socialeye/fonts/', 'href="/fonts/');
        }
      }
    }
  ],
  build: {
    outDir: '../../dist/socialeye',
    emptyOutDir: true
  },
  server: {
    port: 3001,
    proxy: {
      '/socialeye-api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/socialeye-api/, '/api')
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true
      }
    }
  }
})
