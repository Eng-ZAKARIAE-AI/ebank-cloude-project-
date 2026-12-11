import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function PasswordField({ name, label, autoComplete, errorId }: {
  name: string; label: string; autoComplete: 'current-password' | 'new-password'; errorId?: string;
}) {
  const [visible, setVisible] = useState(false);
  const toggleTarget = name === 'confirm_password' ? 'la confirmation du mot de passe' : 'le mot de passe';
  return <div className="floating-field password-field">
    <input id={name} name={name} type={visible ? 'text' : 'password'} placeholder=" "
      autoComplete={autoComplete} required maxLength={128} aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId} />
    <label htmlFor={name}>{label}</label>
    <button type="button" onClick={() => setVisible(value => !value)}
      aria-label={(visible ? 'Masquer ' : 'Afficher ') + toggleTarget}
      aria-pressed={visible} aria-controls={name}>
      {visible ? <EyeOff size={19} /> : <Eye size={19} />}
    </button>
  </div>;
}
