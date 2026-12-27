/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/** Publie dist/version.json : le site hébergé s'en sert pour détecter un nouveau déploiement. */
function versionFile(): Plugin {
  return {
    name: 'idledatalab-version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version }) + '\n' });
    },
  };
}

export default defineConfig({
  plugins: [react(), versionFile()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    // React et three.js à part : ils changent peu, le navigateur les garde en cache d'une version à l'autre.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 10, maxSize: 450_000 },
            { name: 'fiber', test: /node_modules[\\/](@react-three|zustand|its-fine|react-use-measure|use-sync-external-store|suspend-react|three-stdlib)[\\/]/, priority: 5 },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
