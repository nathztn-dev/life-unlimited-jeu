import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { port: 5173 },
  build: { outDir: 'docs', target: 'es2022', chunkSizeWarningLimit: 5000 },
});
