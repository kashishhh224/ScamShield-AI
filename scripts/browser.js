import fs from 'fs';
import path from 'path';

/** @returns {string | null} Absolute path to Chrome, if installed */
export function getChromePath() {
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) return candidate;
    }
    return null;
  }

  if (process.platform === 'darwin') {
    const macPath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    return fs.existsSync(macPath) ? macPath : null;
  }

  return 'google-chrome';
}

/** Env vars so Vite's open helper prefers Chrome */
export function getBrowserEnv() {
  const chrome = getChromePath();
  return chrome ? { BROWSER: chrome } : {};
}
