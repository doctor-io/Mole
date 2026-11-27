import path from 'node:path';
// Starts Vite, watches the main/preload bundle, then launches Electron against the dev server.
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
import { context } from 'esbuild';

const server = await createServer({ configFile: 'vite.config.mts' });
await server.listen();

const ctx = await context({
  entryPoints: ['electron/main.ts', 'electron/preload.ts'],
  bundle: true, platform: 'node', target: 'node20', format: 'cjs',
  external: ['electron'],
  define: { __FORK_ROOT__: JSON.stringify(path.resolve(import.meta.dirname, '../..')) }, sourcemap: true, outdir: 'dist-electron',
});
await ctx.rebuild();
await ctx.watch();

const electronBin = (await import('electron')).default;
const app = spawn(electronBin, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: 'http://localhost:5173' },
});
app.on('exit', async (code) => {
  await ctx.dispose();
  await server.close();
  process.exit(code ?? 0);
});
