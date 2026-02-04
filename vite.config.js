import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      'react': path.resolve(__dirname, './node_modules/react'),
      'react-dom': path.resolve(__dirname, './node_modules/react-dom')
    }
  },
  build: {
    commonjsOptions: {
      include: [/react-window/, /node_modules/],
      transformMixedEsModules: true
    },
    rollupOptions: {
      output: {
        manualChunks: {
          // Vendor chunks separados para mejor caching
          'react-vendor': ['react', 'react-dom'],
          'chart-vendor': ['chart.js', 'react-chartjs-2'],
          'pdf-vendor': ['jspdf'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'ui-vendor': ['react-window']
        }
      }
    },
    chunkSizeWarningLimit: 1000,
    minify: 'esbuild' // Usar esbuild (más rápido y ya incluido en Vite)
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-window', 'react-signature-canvas'],
    exclude: [],
    esbuildOptions: {
      target: 'esnext'
    }
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: false,
    // HMR: por defecto (evita "WebSocket closed without opened" si se abre la página antes de que el servidor esté listo)
    hmr: true,
    watch: {
      usePolling: false
    },
    cors: true,
    // Proxy: en desarrollo las peticiones a /api van al backend (evita CORS y "Failed to fetch")
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      }
    }
  }
})
