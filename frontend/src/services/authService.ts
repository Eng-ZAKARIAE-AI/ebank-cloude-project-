import type { Session } from '../types';
import { api } from './api';

export function login(fields: FormData, signal: AbortSignal) {
  return api<Session>('/auth/login', {
    method: 'POST',
    signal,
    body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }),
  });
}

export function register(fields: FormData, signal: AbortSignal) {
  return api<{ username: string; email: string }>('/auth/register', {
    method: 'POST',
    signal,
    body: JSON.stringify(Object.fromEntries(fields)),
  });
}
