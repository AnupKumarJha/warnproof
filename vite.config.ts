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
        rewrite: resolve(import.meta.dirname, 'rewrite.html'),
        rules: resolve(import.meta.dirname, 'rules.html'),
        snapshot: resolve(import.meta.dirname, 'snapshot.html'),
      },
      // The library only defines things, so a page takes just the modules it uses.
      treeshake: { moduleSideEffects: [{ test: /src\/core\//, sideEffects: false }] },
      // The first page does not wait for the rules of the rewrite page.
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'compare',
              test: /src\/core\/(?:wording\/)?rewrite/,
              includeDependenciesRecursively: false,
            },
          ],
        },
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
