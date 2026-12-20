import { Capacitor } from '@capacitor/core';
import { serverText } from '../i18n/server';

const KEY = 'lsf_token';

/** In the Android app the page is on the phone, so the server's address must be given. On the web it is the same site. */
export const isApp = Capacitor.isNativePlatform();
export const serverAddress = {
  get: () => localStorage.getItem('lsf_server') ?? '',
  set: (v: string) => localStorage.setItem('lsf_server', v.trim().replace(/\/+$/, '').replace(/\/api(\/v1)?$/, '')),
};
// On the web this is empty (same site) unless the build sets VITE_API_URL, as it does on Azure Static Web Apps where the API is on another address.
const WEB_API = (((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_URL) ?? '').replace(/\/+$/, '');
const base = () => (isApp ? serverAddress.get() : WEB_API);


export const token = {
  get: () => localStorage.getItem(KEY),
  set: (t: string | null) => {
    if (t) localStorage.setItem(KEY, t);
    else {
      localStorage.removeItem(KEY);
      localStorage.removeItem('lsf_role');      // the next person starts with their own roles
    }
  },
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public fields: Record<string, string> = {}) {
    super(message);
  }
}

export async function api<T = any>(path: string, options: { method?: string; body?: unknown; form?: FormData; blob?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const t = token.get();
  if (t) headers.Authorization = `Bearer ${t}`;
  const role = localStorage.getItem('lsf_role');
  if (role) headers['X-Active-Role'] = role;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (isApp && !base()) throw new ApiError(serverText('Enter the server address first'), 0);
  let response: Response;
  // never wait forever: give up after 20 seconds (uploads and downloads get longer)
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), options.form || options.blob ? 120000 : 20000);
  try {
    response = await fetch(`${base()}/api/v1${path}`, {
      method: options.method ?? (options.body !== undefined || options.form ? 'POST' : 'GET'),
      headers,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
      signal: stop.signal,
    });
  } catch {
    throw new ApiError(serverText('Cannot reach the server. Check your connection'), 0);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const detail = data?.detail;
    if (response.status === 401 && t && !path.startsWith('/auth/login')) {
      token.set(null);
      window.dispatchEvent(new Event('signed-out'));
    }
    const message = serverText(typeof detail === 'string' ? detail : detail?.message ?? 'Something went wrong');
    const fields = Object.fromEntries(Object.entries((detail?.fields ?? {}) as Record<string, string>).map(([k, v]) => [k, serverText(v)]));
    throw new ApiError(message, response.status, fields);
  }
  return (options.blob ? response.blob() : response.json()) as Promise<T>;
}
