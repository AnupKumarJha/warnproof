import { resolve } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        proof: resolve(import.meta.dirname, 'proof.html'),
        rules: resolve(import.meta.dirname, 'rules.html'),
        snapshot: resolve(import.meta.dirname, 'snapshot.html'),
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    pool: 'threads',
    maxWorkers: 2,
    // Thousands of random files take seconds on a busy laptop. This only stops a test that hangs.
    testTimeout: 60_000,
  },
} as import('vite').UserConfig);
