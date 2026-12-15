import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import wasm from 'vite-plugin-wasm';

// https://vitejs.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      // The package wasm-pack builds into ../pkg (git-ignored), imported by this name. An alias, not
      // a file: dependency in package.json, which Dependabot cannot fetch, so its npm updates failed.
      'wasm-fractal': fileURLToPath(new URL('../pkg/wasm_fractal.js', import.meta.url)),
    },
  },
  plugins: [
    wasm(),
    react()
  ],
  worker: {
    format: 'es',
    plugins: () => [
      wasm()
    ]
  },
  build: {
    target: 'esnext'
  },
  base: '/wasm-fractal/',
});
