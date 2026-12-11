export const WORKER_URL: string = (import.meta.env.VITE_WORKER_URL ?? 'http://localhost:8787').replace(/\/$/, '');
