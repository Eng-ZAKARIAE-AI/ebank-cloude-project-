export interface Session { access: string; name: string }
export interface Account { number: string; label: string; balanceCents: number }
export interface Operation { reference: string; date: string; amountCents: number; counterparty: string }
export interface Receipt { reference: string; destination: string; amountCents: number }

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (options?.body) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api' + path, { ...options, headers, cache: 'no-store' });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const fallback = response.status === 401 ? 'Veuillez vous reconnecter.'
      : response.status === 400 ? 'Vérifiez les informations saisies.'
        : 'Le service est momentanément indisponible.';
    throw new ApiError(response.status, error.detail || fallback);
  }
  return response.json() as Promise<T>;
}

const amounts = new Intl.NumberFormat('fr-MA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function money(cents: number) {
  return amounts.format(cents / 100) + ' MAD';
}

export function parseAmount(text: string) {
  const cleaned = text.trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(cleaned)) return 0;
  const [whole, decimal = ''] = cleaned.split(/[.,]/);
  return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
}
