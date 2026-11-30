import { defineConfig } from 'astro/config';

export default defineConfig({
  vite: {
    server: {
      strictPort: true,
      // Poll because native file-change events can be missed in the local workspace.
      watch: { usePolling: true, interval: 500 },
    },
  },
});
