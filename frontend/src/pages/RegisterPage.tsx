import { ArrowRight, UserPlus } from 'lucide-react';
import { PasswordField } from '../components/PasswordField';
import { useAuthSubmission } from '../hooks/useAuthSubmission';
import { register } from '../services/authService';

const registrationFields = {
  username: 'Identifiant',
  email: 'Adresse e-mail',
  full_name: 'Nom complet',
  password: 'Mot de passe',
  confirm_password: 'Confirmer le mot de passe',
};

export function RegisterPage({ onComplete }: { onComplete: (username: string) => void }) {
  const { error, pending, submit } = useAuthSubmission(register, account => onComplete(account.username));

  function errorId(field: string) {
    return error?.fieldErrors[field]?.length ? 'registration-error-' + field : undefined;
  }

  const invalidFields = Object.entries(registrationFields).filter(([field]) => errorId(field));
  const generalErrors = error?.fieldErrors.non_field_errors ?? [];

  return <form className="login-form" onSubmit={submit} noValidate>
    <div className="form-heading"><span className="form-icon"><UserPlus size={21} /></span>
      <div><h2 tabIndex={-1}>Créer un compte</h2><p className="muted">Inscrivez-vous à EBank.</p></div></div>
    <label className="floating-field">
      <input name="full_name" placeholder=" " autoComplete="name" required maxLength={150}
        aria-invalid={errorId('full_name') ? true : undefined} aria-describedby={errorId('full_name')} />
      <span>{registrationFields.full_name}</span>
    </label>
    <label className="floating-field">
      <input name="username" placeholder=" " autoComplete="username" required maxLength={150}
        aria-invalid={errorId('username') ? true : undefined} aria-describedby={errorId('username')} />
      <span>{registrationFields.username}</span>
    </label>
    <label className="floating-field">
      <input name="email" type="email" placeholder=" " autoComplete="email" required maxLength={254}
        aria-invalid={errorId('email') ? true : undefined} aria-describedby={errorId('email')} />
      <span>{registrationFields.email}</span>
    </label>
    <PasswordField name="password" label={registrationFields.password} autoComplete="new-password"
      errorId={errorId('password')} />
    <PasswordField name="confirm_password" label={registrationFields.confirm_password} autoComplete="new-password"
      errorId={errorId('confirm_password')} />
    {error && <div className="notice error" role="alert">
      {invalidFields.length > 0 || generalErrors.length > 0
        ? <ul className="auth-errors">
          {invalidFields.map(([field, label]) => <li key={field} id={errorId(field)}>
            <strong>{label}.</strong> {error.fieldErrors[field].join(' ')}
          </li>)}
          {generalErrors.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
        : error.message}
    </div>}
    <button className="primary login-submit" disabled={pending}>
      {pending ? <><span className="spinner" aria-hidden="true" />Création…</>
        : <>Créer mon compte <ArrowRight className="button-arrow" size={18} /></>}
    </button>
    <p className="auth-switch">Déjà un compte ? <a href="/login">Se connecter</a></p>
  </form>;
}
