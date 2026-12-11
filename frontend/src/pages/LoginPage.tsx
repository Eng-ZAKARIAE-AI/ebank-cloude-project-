import { ArrowRight, CircleCheck, LockKeyhole } from 'lucide-react';
import { PasswordField } from '../components/PasswordField';
import { useAuthSubmission } from '../hooks/useAuthSubmission';
import { login } from '../services/authService';
import type { Session } from '../types';

export function LoginPage({ onLogin, registeredUsername }: {
  onLogin: (session: Session) => void; registeredUsername?: string;
}) {
  const { error, pending, submit } = useAuthSubmission(login, onLogin);

  return <form className="login-form" onSubmit={submit}>
    <div className="form-heading"><span className="form-icon"><LockKeyhole size={21} /></span>
      <div><h2 tabIndex={-1}>Connexion</h2><p className="muted">Accédez à votre espace EBank.</p></div></div>
    {registeredUsername && <p className="notice success" role="status">
      <CircleCheck size={19} aria-hidden="true" />
      Compte créé avec succès. Vous pouvez maintenant vous connecter.
    </p>}
    <label className="floating-field">
      <input name="username" placeholder=" " autoComplete="username" required maxLength={254}
        defaultValue={registeredUsername} />
      <span>Identifiant ou adresse e-mail</span>
    </label>
    <PasswordField name="password" label="Mot de passe" autoComplete="current-password" />
    {error && <p className="notice error" role="alert">{error.message}</p>}
    <button className="primary login-submit" disabled={pending}>
      {pending ? <><span className="spinner" aria-hidden="true" />Connexion…</>
        : <>Se connecter <ArrowRight className="button-arrow" size={18} /></>}
    </button>
    <p className="auth-switch">Vous n’avez pas de compte ? <a href="/register">Créer un compte</a></p>
  </form>;
}
