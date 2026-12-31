import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

// Production is served from https://aitycoon.in/academy2/.
// Override with VITE_BASE_PATH if the app is hosted at a different path.
const base = process.env.VITE_BASE_PATH || '/academy2/';

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    // Mirror the URL path on disk (dist/academy2/...) so static hosts serve
    // assets at /academy2/assets/* without extra rewrites.
    outDir: path.join('dist', base),
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
