import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import type { Operation } from '../types';
import { money } from '../utils/format';

export function TransactionHistory({ operations, error, recent }: {
  operations?: Operation[];
  error: string;
  recent: boolean;
}) {
  return <section className="panel activity">
    <div className="section-head"><h2>{recent ? 'Dernières opérations' : 'Historique des opérations'}</h2></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    {!operations && !error && <p className="muted" role="status">Chargement de l’historique…</p>}
    {operations?.length === 0 && <p className="empty">Aucune opération pour le moment.</p>}
    {!!operations?.length && <div className="overflow-x-auto">
      <table className="history-table">
        <thead><tr><th scope="col">Opération</th><th scope="col">Date</th>
          <th scope="col">Compte</th><th scope="col">Montant</th></tr></thead>
        <tbody>{(recent ? operations.slice(0, 5) : operations).map(item => <tr
          key={item.reference + '-' + item.accountNumber}>
          <td><div className="flex items-center gap-3">
            <span className={item.amountCents > 0 ? 'direction incoming' : 'direction'} aria-hidden="true">
              {item.amountCents > 0 ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}
            </span>
            <div><strong>{item.description || (item.amountCents > 0 ? 'Virement reçu' : 'Virement envoyé')}</strong>
              <small>{item.amountCents > 0 ? 'De ' : 'Vers '}{item.counterparty}</small></div>
          </div></td>
          <td>{new Date(item.date).toLocaleDateString('fr-MA')}</td>
          <td>{item.accountNumber}</td>
          <td className={item.amountCents > 0 ? 'positive' : ''}>
            {item.amountCents > 0 ? '+' : ''}{money(item.amountCents)}
          </td>
        </tr>)}</tbody>
      </table>
    </div>}
  </section>;
}
