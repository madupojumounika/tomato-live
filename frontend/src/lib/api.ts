const rawApiBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '') || '';
export const API_BASE_URL = rawApiBase
  ? /^https?:\/\//i.test(rawApiBase)
    ? rawApiBase
    : `https://${rawApiBase}`
  : 'http://localhost:4000';

const TOKEN_STORAGE_KEY = 'tomato_live_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> } = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers ?? {})
  };
  if (token && !headers.Authorization) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = { message: text };
  }

  if (!response.ok) {
    const errObj = (json.error ?? {}) as { code?: string; message?: string; details?: unknown };
    throw new ApiError(
      response.status,
      errObj.code ?? 'API_ERROR',
      errObj.message ?? `Request failed (${response.status})`,
      errObj.details
    );
  }

  return json as T;
}

export function openSseStream(path: string): EventSource {
  const token = getStoredToken();
  const separator = path.includes('?') ? '&' : '?';
  const url = token
    ? `${API_BASE_URL}${path}${separator}token=${encodeURIComponent(token)}`
    : `${API_BASE_URL}${path}`;
  return new EventSource(url);
}
