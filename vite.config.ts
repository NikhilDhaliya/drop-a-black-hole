import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** The credits travel with the page: some of the licences ask for that. */
const text = (): string => readFileSync(new URL('CREDITS.md', import.meta.url), 'utf8');
const credits: Plugin = {
  name: 'credits',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'credits.txt', source: text() }); },
  configureServer(s) { s.middlewares.use('/credits.txt', (_, r) => { r.setHeader('content-type', 'text/plain; charset=utf-8'); r.end(text()); }); },
};

export default defineConfig({ plugins: [credits], build: { target: ['es2021', 'safari15.4'], license: { fileName: 'licenses.txt' } } });
