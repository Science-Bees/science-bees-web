import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const sourcePath = (layer) => fileURLToPath(new URL(`./src/${layer}`, import.meta.url));

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 900,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
  resolve: {
    alias: {
      '@app': sourcePath('app'),
      '@pages': sourcePath('pages'),
      '@widgets': sourcePath('widgets'),
      '@features': sourcePath('features'),
      '@entities': sourcePath('entities'),
      '@shared': sourcePath('shared'),
    },
  },
});
