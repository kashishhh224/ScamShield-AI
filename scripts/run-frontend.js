import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBrowserEnv } from './browser.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');

const child = spawn(process.execPath, [viteBin], {
  stdio: 'inherit',
  cwd: root,
  env: { ...process.env, ...getBrowserEnv() },
  shell: false,
});

child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => {
  console.error('Failed to start frontend:', err.message);
  process.exit(1);
});
