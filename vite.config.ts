import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.RUNNER_BACKEND_URL;
  const sessionTarget = env.RUNNER_SESSION_URL || 'http://127.0.0.1:8765';
  for (const [name, value] of [['RUNNER_BACKEND_URL', target], ['RUNNER_SESSION_URL', sessionTarget]]) {
    if (!value) throw new Error(`${name} must point to a local HTTP backend.`);
    const backend = new URL(value);
    if (!['http:', 'https:'].includes(backend.protocol) ||
        !['127.0.0.1', 'localhost', '[::1]'].includes(backend.hostname)) {
      throw new Error(`${name} must point to a local HTTP backend.`);
    }
  }
  const proxy = {
    '/api': { target, changeOrigin: true },
    '/runner-session': {
      target: sessionTarget,
      changeOrigin: true,
      rewrite: () => '/',
    },
  };
  return {
    plugins: [react(), tailwindcss()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      clearMocks: true,
    },
  };
});
