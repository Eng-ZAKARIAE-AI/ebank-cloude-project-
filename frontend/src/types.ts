export interface Session { access_token: string; refresh_token: string; name: string }
export interface Account { id: string; number: string; label: string; type: 'CHECKING' | 'SAVINGS'; currency: string; balanceCents: number }
export interface Operation {
  reference: string; date: string; amountCents: number; counterparty: string; accountNumber: string; description: string;
}
export interface Receipt { reference: string; destination: string; amountCents: number }
