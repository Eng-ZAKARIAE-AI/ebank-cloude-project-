import { useEffect, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, Building2, CircleCheck,
  Clock3, Eye, EyeOff, LayoutDashboard, LockKeyhole, LogOut, ShieldCheck, Wallet, Wifi,
} from 'lucide-react';
import { api, ApiError, money, parseAmount } from './api';
import type { Account, Operation, Receipt, Session } from './api';
import './style.css';

function Brand() {
  return <div className="brand"><span className="brand-icon"><Building2 size={20} /></span> EBank</div>;
}

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const tiltFrame = useRef(0);

  function tiltCard(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'touch') return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - .5;
    const y = (event.clientY - bounds.top) / bounds.height - .5;
    cancelAnimationFrame(tiltFrame.current);
    tiltFrame.current = requestAnimationFrame(() => {
      cardRef.current?.style.setProperty('--rotate-x', `${-y * 10}deg`);
      cardRef.current?.style.setProperty('--rotate-y', `${x * 14}deg`);
      cardRef.current?.style.setProperty('--glare-x', `${x * 34}px`);
      cardRef.current?.style.setProperty('--glare-y', `${y * 34}px`);
    });
  }

  function resetCard() {
    cancelAnimationFrame(tiltFrame.current);
    cardRef.current?.style.setProperty('--rotate-x', '0deg');
    cardRef.current?.style.setProperty('--rotate-y', '0deg');
    cardRef.current?.style.setProperty('--glare-x', '0px');
    cardRef.current?.style.setProperty('--glare-y', '0px');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      onLogin(await api<Session>('/auth/login', undefined, {
        method: 'POST',
        body: JSON.stringify({ username: fields.get('username'), password: fields.get('password') }),
      }));
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'Connexion au service impossible.');
    } finally {
      setPending(false);
    }
  }

  return <main className="login-page">
    <section className="login-intro">
      <div className="ambient-orb orb-one" /><div className="ambient-orb orb-two" />
      <div className="architectural-grid" />
      <div className="intro-brand"><Brand /></div>
      <div className="intro-content">
        <p className="intro-label">ESPACE CLIENT</p>
        <h1>Gérez vos comptes en ligne.</h1>
        <p className="intro-copy">Consultez vos soldes et effectuez vos virements dans un espace unique.</p>
        <div className="bank-card-stage" ref={cardRef} onPointerMove={tiltCard} onPointerLeave={resetCard}>
          <div className="virtual-card" aria-hidden="true">
            <div className="card-glare" />
            <div className="card-header"><span>EBank</span><Wifi size={24} /></div>
            <div className="card-chip"><span /><span /></div>
            <p className="card-number">•••• &nbsp;•••• &nbsp;•••• &nbsp;4242</p>
            <div className="card-footer"><span><small>Titulaire</small>CLIENT EBANK</span>
              <span><small>Expire</small>09/29</span></div>
          </div>
        </div>
      </div>
      <div className="login-note"><ShieldCheck size={18} /> Banque de démonstration</div>
    </section>
    <section className="login-body">
      <form className="login-form" onSubmit={submit}>
        <div className="form-heading"><span className="form-icon"><LockKeyhole size={21} /></span>
          <div><h2>Connexion</h2><p className="muted">Accédez à votre espace EBank.</p></div></div>
        <label className="floating-field">
          <input name="username" placeholder=" " autoComplete="username" required maxLength={150} />
          <span>Identifiant</span>
        </label>
        <label className="floating-field password-field">
          <input name="password" type={showPassword ? 'text' : 'password'} placeholder=" "
            autoComplete="current-password" required maxLength={128} />
          <span>Mot de passe</span>
          <button type="button" onClick={() => setShowPassword(value => !value)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={showPassword}>
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </label>
        <div className="form-options">
          <label className="remember-field"><input type="checkbox" name="remember" /> <span>Se souvenir de moi</span></label>
          <a href="#mot-de-passe-oublie">Mot de passe oublié ?</a>
        </div>
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="primary login-submit" disabled={pending}>
          {pending ? <><span className="spinner" aria-hidden="true" />Connexion…</>
            : <>Se connecter <ArrowRight className="button-arrow" size={18} /></>}
        </button>
      </form>
    </section>
  </main>;
}

const navigation = [
  { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { id: 'accounts', label: 'Mes comptes', icon: Wallet },
  { id: 'transfer', label: 'Virement', icon: ArrowUpRight },
  { id: 'history', label: 'Historique', icon: Clock3 },
] as const;
type Page = typeof navigation[number]['id'];

function Dashboard({ session, logout }: { session: Session; logout: () => void }) {
  const [page, setPage] = useState<Page>('overview');
  const [accounts, setAccounts] = useState<Account[]>();
  const [selected, setSelected] = useState('');
  const [operations, setOperations] = useState<Operation[]>();
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const account = accounts?.find(item => item.number === selected) ?? accounts?.[0];
  const accountNumber = account?.number;

  useEffect(() => {
    const request = new AbortController();
    api<Account[]>('/accounts', session.access, { signal: request.signal })
      .then(items => { setAccounts(items); setError(''); })
      .catch(failure => {
        if (request.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 401) logout();
        else setError('Impossible de charger les comptes.');
      });
    return () => request.abort();
  }, [session.access, revision, logout]);

  useEffect(() => {
    if (!accountNumber) return;
    const request = new AbortController();
    setOperations(undefined);
    setHistoryError('');
    api<Operation[]>('/accounts/' + accountNumber + '/operations', session.access, { signal: request.signal })
      .then(setOperations)
      .catch(failure => {
        if (request.signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 401) logout();
        else setHistoryError('Impossible de charger les opérations.');
      });
    return () => request.abort();
  }, [accountNumber, session.access, revision, logout]);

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
        {error && <div className="notice error" role="alert">{error} <button className="text-button"
          onClick={() => setRevision(value => value + 1)}>Réessayer</button></div>}
        {!accounts && !error && <p role="status">Chargement des comptes…</p>}
        {accounts && !accounts.length && <p>Aucun compte disponible.</p>}
        {account && (page === 'overview' || page === 'accounts') && <section className="account-grid" aria-label="Soldes des comptes">
          {accounts?.map(item => <button type="button" key={item.number} className="account-card" onClick={() => {
            setSelected(item.number);
            if (page === 'accounts') setPage('history');
          }} aria-pressed={item.number === account.number}>
            <span className="account-title"><Wallet size={18} />{item.label}</span>
            <strong>{money(item.balanceCents)}</strong><small>{item.number}</small>
          </button>)}
        </section>}
        {account && (page === 'overview' || page === 'history') && <section className="panel activity">
          <div className="section-head"><h2>{page === 'overview' ? 'Dernières opérations' : 'Opérations du compte'}</h2>
            <label className="sr-only" htmlFor="history-account">Compte à consulter</label>
            <select id="history-account" value={account.number} onChange={event => setSelected(event.target.value)}>
              {accounts?.map(item => <option key={item.number} value={item.number}>{item.label} · {item.number}</option>)}
            </select></div>
          {historyError && <p className="notice error" role="alert">{historyError}</p>}
          {!operations && !historyError && <p className="muted" role="status">Chargement de l’historique…</p>}
          {operations?.length === 0 && <p className="empty">Aucune opération sur ce compte.</p>}
          {!!operations?.length && <ul className="operations">
            {(page === 'overview' ? operations.slice(0, 5) : operations).map(item => <li key={item.reference}>
              <span className={item.amountCents > 0 ? 'direction incoming' : 'direction'}>
                {item.amountCents > 0 ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}
              </span>
              <div><strong>{item.amountCents > 0 ? 'Virement reçu' : 'Virement envoyé'}</strong>
                <small>{item.counterparty} · {new Date(item.date).toLocaleDateString('fr-MA')}</small></div>
              <strong className={item.amountCents > 0 ? 'positive' : ''}>{item.amountCents > 0 ? '+' : ''}{money(item.amountCents)}</strong>
            </li>)}
          </ul>}
        </section>}
        {page === 'transfer' && account && accounts && <TransferForm accounts={accounts} selected={account.number}
          token={session.access} logout={logout} onComplete={() => setRevision(value => value + 1)} />}
      </div>
    </main>
  </div>;
}

function TransferForm({ accounts, selected, token, logout, onComplete }: {
  accounts: Account[]; selected: string; token: string; logout: () => void; onComplete: () => void;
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
    if (amountCents < 1 || amountCents > 100_000_000 || !/^EB-\d{6}$/.test(destination)) {
      setError('Vérifiez le montant et le numéro du compte bénéficiaire.');
      return;
    }
    const body = JSON.stringify({ source: fields.get('source'), destination, amountCents });
    if (lastRequest.current?.body !== body) lastRequest.current = { body, key: crypto.randomUUID() };
    setPending(true);
    try {
      const result = await api<Receipt>('/transfers', token, {
        method: 'POST', body, headers: { 'Idempotency-Key': lastRequest.current.key },
      });
      lastRequest.current = undefined;
      setReceipt(result);
      form.reset();
      onComplete();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) logout();
      else setError(failure instanceof ApiError ? failure.message : 'La réponse est indisponible. Vous pouvez réessayer.');
    } finally {
      setPending(false);
    }
  }

  return <form className="panel transfer-form" onSubmit={submit}>
    <h2>Nouveau virement</h2>
    <label>Compte à débiter<select name="source" defaultValue={selected}>
      {accounts.map(item => <option key={item.number} value={item.number}>{item.label} · {item.number}</option>)}
    </select></label>
    <label>Compte bénéficiaire<input name="destination" placeholder="EB-200001" required maxLength={9} /></label>
    <label>Montant en MAD<input name="amount" inputMode="decimal" placeholder="0,00" required /></label>
    {error && <p className="notice error" role="alert">{error}</p>}
    {receipt && <div className="notice success" role="status"><CircleCheck size={20} /><div>
      <strong>{money(receipt.amountCents)} envoyés vers {receipt.destination}</strong>
      <small>Référence {receipt.reference}</small>
    </div></div>}
    <button className="primary" disabled={pending}>{pending ? 'Envoi…' : 'Effectuer le virement'} <ArrowRight size={18} /></button>
  </form>;
}

function App() {
  const [session, setSession] = useState<Session>();
  const logout = useRef(() => setSession(undefined)).current;
  return session ? <Dashboard session={session} logout={logout} /> : <Login onLogin={setSession} />;
}

createRoot(document.getElementById('root')!).render(<App />);
