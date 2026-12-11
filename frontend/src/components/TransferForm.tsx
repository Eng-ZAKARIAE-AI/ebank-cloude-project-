import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, CircleCheck } from 'lucide-react';
import { ApiError } from '../services/api';
import { transfer } from '../services/bankingService';
import type { Account, Receipt } from '../types';
import { money, parseAmount } from '../utils/format';

export function TransferForm({ accounts, selected, onSourceChange, onComplete }: {
  accounts: Account[]; selected: string; onSourceChange: (number: string) => void; onComplete: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt>();
  const lastRequest = useRef<{ body: string; key: string } | undefined>(undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const amountCents = parseAmount(String(fields.get('amount')));
    const destination = String(fields.get('destination')).trim().toUpperCase();
    setError('');
    setReceipt(undefined);
    if (amountCents < 1 || amountCents > 100_000_000 || !/^EB-\d{6,19}$/.test(destination)) {
      setError('Vérifiez le montant et le numéro du compte bénéficiaire.');
      return;
    }
    const body = JSON.stringify({ fromAccountId: fields.get('source'), toAccountNumber: destination,
      amount: amountCents / 100, description: fields.get('description') });
    if (lastRequest.current?.body !== body) lastRequest.current = { body, key: crypto.randomUUID() };
    setPending(true);
    try {
      const result = await transfer(body, lastRequest.current.key);
      lastRequest.current = undefined;
      setReceipt(result);
      form.reset();
      onComplete();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'La réponse est indisponible. Vous pouvez réessayer.');
    } finally {
      setPending(false);
    }
  }

  return <form className="panel transfer-form" onSubmit={submit}>
    <h2>Nouveau virement</h2>
    <label>Compte à débiter<select name="source" value={selected}
      onChange={event => onSourceChange(event.target.value)}>
      {accounts.map(item => <option key={item.number} value={item.number}>{item.label} · {item.number}</option>)}
    </select></label>
    <label>Compte bénéficiaire<input name="destination" placeholder="EB-200001" required maxLength={22} /></label>
    <label>Montant en MAD<input name="amount" inputMode="decimal" placeholder="0,00" required /></label>
    <label>Libellé (facultatif)<input name="description" maxLength={140} /></label>
    {error && <p className="notice error" role="alert">{error}</p>}
    {receipt && <div className="notice success" role="status"><CircleCheck size={20} /><div>
      <strong>{money(receipt.amountCents)} envoyés vers {receipt.destination}</strong>
      <small>Référence {receipt.reference}</small>
    </div></div>}
    <button className="primary" disabled={pending}>{pending ? 'Envoi…' : 'Effectuer le virement'} <ArrowRight size={18} /></button>
  </form>;
}
