import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r('./client'),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@shared': r('./shared') },
  },
  server: {
    port: 5173,
    host: true,
    proxy: { '/api': 'http://localhost:3000' },
    fs: { allow: [r('.')] },
  },
  build: {
    outDir: r('./dist'),
    emptyOutDir: true,
  },
});
