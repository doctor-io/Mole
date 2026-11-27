import path from 'node:path';
import { build } from 'esbuild';

const watch = process.argv.includes('--watch');
const common = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['electron'],
  define: { __FORK_ROOT__: JSON.stringify(path.resolve(import.meta.dirname, '../..')) },
  sourcemap: true,
  outdir: 'dist-electron',
  logLevel: 'info',
};

if (watch) {
  const { context } = await import('esbuild');
  const ctx = await context({ ...common, entryPoints: ['electron/main.ts', 'electron/preload.ts'] });
  await ctx.watch();
} else {
  await build({ ...common, entryPoints: ['electron/main.ts', 'electron/preload.ts'] });
}
