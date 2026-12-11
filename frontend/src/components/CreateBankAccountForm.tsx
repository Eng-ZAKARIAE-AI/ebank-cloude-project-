import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { ApiError } from '../services/api';
import { createAccount } from '../services/bankingService';
import type { Account } from '../types';

export function CreateBankAccountForm({ onComplete }: { onComplete: (account: Account) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<Account>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setCreated(undefined);
    const type = new FormData(event.currentTarget).get('type') as Account['type'];
    try {
      const account = await createAccount(type);
      setCreated(account);
      onComplete(account);
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Impossible d’ouvrir le compte.');
    } finally {
      setPending(false);
    }
  }

  return <form className="panel transfer-form" onSubmit={submit}>
    <h2>Ouvrir un compte</h2>
    <label>Type de compte<select name="type">
      <option value="CHECKING">Compte courant</option><option value="SAVINGS">Compte épargne</option>
    </select></label>
    {error && <p className="notice error" role="alert">{error}</p>}
    {created && <p className="notice success" role="status">Compte {created.number} ouvert.</p>}
    <button className="primary" disabled={pending}>{pending ? 'Ouverture…' : 'Ouvrir le compte'} <ArrowRight size={18} /></button>
  </form>;
}
