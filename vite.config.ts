import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `base: './'` plus hash routing means the same build works from a project page
// (https://user.github.io/repo/), a user page, or a custom domain — no rebuild.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
