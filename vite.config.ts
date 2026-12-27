import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const page = (rel) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  base: '/',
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
        home: page('./index.html'),
        servers: page('./servers/index.html'),
        admin: page('./admin/index.html'),
      },
    },
  },
});
