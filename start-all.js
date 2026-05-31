/* eslint-disable */
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const node = process.execPath;

console.log('🛡️  Starting ScamShield AI (frontend :3000, backend :5000)...\n');

function spawnProcess(label, args, extraEnv = {}) {
  const child = spawn(node, args, {
    stdio: 'inherit',
    cwd: __dirname,
    env: { ...process.env, ...extraEnv },
    shell: false,
  });

  child.on('error', (err) => {
    console.error(`❌ Failed to start ${label}:`, err.message);
  });

  return child;
}

// Backend on localhost:5000
const backend = spawnProcess('backend', [path.join(__dirname, 'server', 'index.js')]);

// Frontend on localhost:3000 — opens Chrome via BROWSER env when Vite is ready
const frontendScript = path.join(__dirname, 'scripts', 'run-frontend.js');
const frontend = spawnProcess('frontend', [frontendScript]);

const children = [backend, frontend];

function cleanExit() {
  console.log('\nStopping servers...');
  for (const child of children) {
    try {
      child.kill();
    } catch {
      /* ignore */
    }
  }
  process.exit();
}

process.on('SIGINT', cleanExit);
process.on('SIGTERM', cleanExit);
