import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Relative paths so the built app works from any folder or sub-path on a static host.
  base: './',
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(root, 'src') } },
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
});
