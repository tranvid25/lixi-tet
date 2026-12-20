// Build web của FE vào backend/public, trỏ API cùng link. Không ghi gì vào /frontend.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const frontend = fileURLToPath(new URL('../../frontend', import.meta.url));
const out = fileURLToPath(new URL('../public', import.meta.url));
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', out, '--emptyOutDir'], {
  cwd: frontend,
  env: { ...process.env, VITE_API_BASE_URL: '/api', VITE_MOCK_MODE: 'false' },
  stdio: 'inherit',
});
