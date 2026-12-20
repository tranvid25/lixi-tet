export type MockModeSetting = 'auto' | 'true' | 'false';

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8787/api'
).replace(/\/+$/, '');

export const MOCK_MODE_SETTING: MockModeSetting = (() => {
  const raw = (import.meta.env.VITE_MOCK_MODE || 'auto').toLowerCase();
  if (raw === 'true' || raw === 'false') return raw;
  return 'auto';
})();
