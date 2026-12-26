import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'design', 'landscape-ui');
const target = path.join(root, 'dist', 'design', 'landscape-ui');

if (!fs.existsSync(source)) {
  console.warn('[copy-ui] design/landscape-ui not found, skipping');
  process.exit(0);
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.cpSync(source, target, { recursive: true });
console.log('[copy-ui] copied design/landscape-ui -> dist/design/landscape-ui');
