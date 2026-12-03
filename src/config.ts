/** API endpoint for the Apps Script backend. Set in .env as VITE_API_URL. */
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || '';

export const APP_NAME = 'PotholeWatch Kerala';
export const ADMIN_PATH = '/admin';

/** True when the site is not yet pointed at a Sheet. UI shows setup instructions. */
export const isConfigured = (): boolean => API_URL.length > 0;
