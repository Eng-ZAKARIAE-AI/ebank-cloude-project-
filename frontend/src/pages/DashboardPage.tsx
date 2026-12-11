import { useState } from 'react';
import { ArrowUpRight, Clock3, LayoutDashboard, LogOut, Wallet } from 'lucide-react';
import { AccountCards } from '../components/AccountCards';
import { Brand } from '../components/Brand';
import { CreateBankAccountForm } from '../components/CreateBankAccountForm';
import { TransactionHistory } from '../components/TransactionHistory';
import { TransferForm } from '../components/TransferForm';
import { useBankingData } from '../hooks/useBankingData';
import type { Session } from '../types';
import { money } from '../utils/format';

const navigation = [
  { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { id: 'accounts', label: 'Mes comptes', icon: Wallet },
  { id: 'transfer', label: 'Virement', icon: ArrowUpRight },
  { id: 'history', label: 'Historique', icon: Clock3 },
] as const;
type Page = typeof navigation[number]['id'];

export function DashboardPage({ session, logout }: { session: Session; logout: () => void }) {
  const [page, setPage] = useState<Page>('overview');
  const [selected, setSelected] = useState('');
  const { accounts, operations, accountsError, historyError, reload } = useBankingData();
  const account = accounts?.find(item => item.number === selected) ?? accounts?.[0];
  const total = accounts?.reduce((sum, item) => sum + item.balanceCents, 0);

  const title = navigation.find(item => item.id === page)?.label;
  return <div className="workspace">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Espace client">
        {navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button"
          aria-current={id === page ? 'page' : undefined} onClick={() => setPage(id)}>
          <Icon size={19} /> {label}
        </button>)}
      </nav>
      <button type="button" className="signout" onClick={logout}><LogOut size={18} /> Déconnexion</button>
    </aside>
    <main className="main">
      <header className="page-head"><span>Espace client <span className="crumb">/ {title}</span></span>
        <span className="avatar" title={session.name}>{session.name[0]?.toUpperCase()}</span></header>
      <div className="page-content">
        <div className="title-row">
          <div><h1>{page === 'overview' ? 'Bonjour, ' + session.name : title}</h1>
            {page === 'overview' && <p className="muted">Retrouvez vos soldes et vos dernières opérations.</p>}
          </div>
          {page === 'overview' && <button className="primary compact" onClick={() => setPage('transfer')}>
            <ArrowUpRight size={18} /> Nouveau virement
          </button>}
        </div>
        {accountsError && <div className="notice error" role="alert">{accountsError} <button className="text-button"
          onClick={reload}>Réessayer</button></div>}
        {!accounts && !accountsError && <p role="status">Chargement des comptes…</p>}
        {accounts && !accounts.length && <p>Aucun compte disponible.</p>}
        {page === 'overview' && total !== undefined && <section className="panel total-balance">
          <h2>Solde total</h2><p className="mt-2 text-3xl font-bold tracking-tight">{money(total)}</p>
        </section>}
        {account && accounts && (page === 'overview' || page === 'accounts') && <AccountCards
          accounts={accounts} selected={account.number} onSelect={setSelected} />}
        {page === 'accounts' && <CreateBankAccountForm onComplete={created => {
          setSelected(created.number);
          reload();
        }} />}
        {account && accounts && (page === 'overview' || page === 'transfer') && <TransferForm
          accounts={accounts} selected={account.number} onSourceChange={setSelected}
          onComplete={reload} />}
        {(page === 'overview' || page === 'history') && <TransactionHistory
          operations={operations} error={historyError} recent={page === 'overview'} />}
      </div>
    </main>
  </div>;
}
