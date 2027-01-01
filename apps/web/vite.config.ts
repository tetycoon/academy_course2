import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// Public path the app is served from: '/' for the Lightsail/nginx deploy.
// The Vercel build sets VITE_BASE_PATH=/academy2/ (see the root vercel.json).
const base = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // three.js is already isolated by the lazy scene imports; this keeps the
    // long-lived vendor code in its own cacheable chunks so a UI change does not
    // invalidate the whole bundle.
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-data': ['@tanstack/react-query', 'axios', 'zustand'],
        },
      },
    },
    // The 3D scene chunk is intentionally large and only ever fetched lazily.
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:4001',
        changeOrigin: true,
      },
      // Uploaded media is served by the API at origin-relative /uploads paths.
      // Proxy them so relative media URLs work without hardcoding a port.
      '/uploads': {
        target: 'http://localhost:4001',
        changeOrigin: true,
      },
    },
  },
});
