import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { ShieldCheck, Wifi } from 'lucide-react';
import { Brand } from './Brand';

export function AuthLayout({ isRegistration, children }: {
  isRegistration: boolean;
  children: ReactNode;
}) {
  const previousView = useRef(isRegistration);
  const formArea = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const tiltFrame = useRef(0);

  useEffect(() => {
    if (previousView.current !== isRegistration) formArea.current?.querySelector('h2')?.focus();
    previousView.current = isRegistration;
  }, [isRegistration]);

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
    <section className="login-body" ref={formArea}>
      {children}
    </section>
  </main>;
}
