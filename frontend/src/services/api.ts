export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly fieldErrors: Record<string, string[]> = {}) {
    super(message);
  }
}

export const UNAUTHORIZED_EVENT = 'ebank-unauthorized';

let accessToken: string | undefined;

export function setAccessToken(token?: string) {
  accessToken = token;
}

export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const token = accessToken;
  const headers = new Headers(options?.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (options?.body) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api' + path, { ...options, headers, cache: 'no-store' });
  if (!response.ok) {
    if (response.status === 401 && token && token === accessToken) {
      setAccessToken();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    const payload: unknown = await response.json().catch(() => null);
    const error = payload !== null && typeof payload === 'object' ? payload as Record<string, unknown> : {};
    const fieldErrors = Object.fromEntries(Object.entries(error).flatMap(([field, messages]) => {
      if (!Array.isArray(messages)) return [];
      return [[field, messages.filter((message): message is string => typeof message === 'string')]];
    }));
    const fallback = response.status === 401 ? 'Veuillez vous reconnecter.'
      : response.status === 400 ? 'Vérifiez les informations saisies.'
        : 'Le service est momentanément indisponible.';
    throw new ApiError(response.status, typeof error.detail === 'string' ? error.detail : fallback, fieldErrors);
  }
  return response.json() as Promise<T>;
}
