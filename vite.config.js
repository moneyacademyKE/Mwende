import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solidPlugin()],
  build: {
    target: 'esnext',
  },
  server: {
    port: 3000,
  },
  test: {
    environment: 'node',
    server: {
      deps: {
        external: ['node:sqlite']
      }
    }
  },
  ssr: {
    external: ['node:sqlite']
  }
});
