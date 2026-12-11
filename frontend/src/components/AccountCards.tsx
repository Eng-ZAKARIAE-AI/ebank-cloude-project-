import { Wallet } from 'lucide-react';
import type { Account } from '../types';
import { money } from '../utils/format';

export function AccountCards({ accounts, selected, onSelect }: {
  accounts: Account[];
  selected: string;
  onSelect: (number: string) => void;
}) {
  return <section className="account-grid" aria-label="Soldes des comptes">
    {accounts.map(item => <button type="button" key={item.number} className="account-card" onClick={() => onSelect(item.number)} aria-pressed={item.number === selected}>
      <span className="account-title"><Wallet size={18} />{item.label}</span>
      <strong>{money(item.balanceCents)}</strong><small>{item.number}</small>
    </button>)}
  </section>;
}
