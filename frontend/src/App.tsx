import { useState } from 'react';
import { AuthLayout } from './components/AuthLayout';
import { useSession } from './hooks/useSession';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

export function App() {
  const { session, signIn, logout } = useSession();
  const [isRegistration, setRegistration] = useState(() => window.location.pathname === '/register');
  const [registeredUsername, setRegisteredUsername] = useState<string>();

  function registrationComplete(username: string) {
    window.history.replaceState(null, '', '/login');
    setRegisteredUsername(username);
    setRegistration(false);
  }

  if (session) return <DashboardPage session={session} logout={logout} />;

  return <AuthLayout isRegistration={isRegistration}>
    {isRegistration ? <RegisterPage onComplete={registrationComplete} />
      : <LoginPage onLogin={signIn} registeredUsername={registeredUsername} />}
  </AuthLayout>;
}
