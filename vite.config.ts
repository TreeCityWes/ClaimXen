import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Keeps the variable name the Vercel project and .env files already use.
  const env = loadEnv(mode, process.cwd(), ['REACT_APP_', 'VITE_']);
  const projectId = env.REACT_APP_WALLETCONNECT_PROJECT_ID?.trim() || env.VITE_WALLETCONNECT_PROJECT_ID?.trim() || '';

  return {
    plugins: [react()],
    define: {
      'process.env.REACT_APP_WALLETCONNECT_PROJECT_ID': JSON.stringify(projectId),
    },
    server: { port: 3000 },
    build: { outDir: 'build' },
    test: { globals: true, include: ['src/**/*.test.ts'] },
  };
});
