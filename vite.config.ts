import { defineConfig } from 'vite';

const rootHtml = decodeURIComponent(new URL('./index.html', import.meta.url).pathname);
const qzumHtml = decodeURIComponent(new URL('./qzum.html', import.meta.url).pathname);

export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      input: {
        main: rootHtml,
        qzum: qzumHtml,
      },
    },
  },
});
