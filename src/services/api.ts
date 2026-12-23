export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!API_BASE_URL) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

function formatNonJsonError(status: number, rawText: string, path: string): string {
  const looksLikeHtml = /<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]/i.test(rawText);
  if (status === 405 && path.startsWith('/api')) {
    return 'Cannot sign in here because this static host (such as GitHub Pages) does not run the StudyAI Node.js backend. Deploy the full app to a Node.js host (like Render or Railway), or set VITE_API_BASE_URL to your deployed backend URL.';
  }
  if (status === 404 && path.startsWith('/api')) {
    return 'StudyAI backend API endpoint was not found. If this frontend is hosted on GitHub Pages, deploy the backend server and configure VITE_API_BASE_URL.';
  }
  if (looksLikeHtml) {
    return `Server returned an unexpected response (${status}). Please verify the StudyAI backend server is running.`;
  }
  return rawText.trim() || `Request failed (${status})`;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'StudyAI');

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') ?? '';
  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = { error: formatNonJsonError(response.status, text, path) };
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' && data !== null && 'error' in data
        ? String((data as { error: unknown }).error)
        : `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}
