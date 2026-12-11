import type { Account, Operation, Receipt } from '../types';
import { api } from './api';

export function getAccounts(signal: AbortSignal) {
  return api<Account[]>('/accounts', { signal });
}

export function getTransfers(signal: AbortSignal) {
  return api<Operation[]>('/transfers', { signal });
}

export function createAccount(type: Account['type']) {
  return api<Account>('/accounts', { method: 'POST', body: JSON.stringify({ type }) });
}

export function transfer(body: string, idempotencyKey: string) {
  return api<Receipt>('/transfers', {
    method: 'POST',
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}
