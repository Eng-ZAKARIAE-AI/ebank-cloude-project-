import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  LayoutGrid,
  Maximize,
  Minimize,
  RotateCcw,
  X,
} from 'lucide-react'
import { defense, number, titles } from './config'
import { Slide } from './Slides'

const last = titles.length - 1

function currentPage() {
  const p = Number(location.hash.slice(1)) - 1
  return Number.isInteger(p) && p >= 0 && p <= last ? p : 0
}

export default function App() {
  const [page, setPage] = useState(currentPage)
  const [full, setFull] = useState(false)
  const [error, setError] = useState(false)
  const [checks, setChecks] = useState<string[]>([])
  const menu = useRef<HTMLDialogElement>(null)
  const main = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()

  function go(index: number) {
    menu.current?.close()
    if (index < 0 || index > last) return
    if (index === 0 && page === last) setChecks([])
    if (page !== index) location.hash = String(index + 1)
  }

  useEffect(() => {
    const update = () => {
      setPage(currentPage())
      main.current?.scrollTo(0, 0)
    }
    const screenChange = () => setFull(Boolean(document.fullscreenElement))
    const keydown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || menu.current?.open) return
      switch (e.key) {
        case 'ArrowRight':
        case 'PageDown':
          go(page + 1)
          break
        case 'ArrowLeft':
        case 'PageUp':
          go(page - 1)
          break
        case 'Home':
          go(0)
          break
        case 'End':
          go(last)
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('hashchange', update)
    document.addEventListener('fullscreenchange', screenChange)
    window.addEventListener('keydown', keydown)
    return () => {
      window.removeEventListener('hashchange', update)
      document.removeEventListener('fullscreenchange', screenChange)
      window.removeEventListener('keydown', keydown)
    }
  }, [page])

  async function toggleScreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setError(true)
      setTimeout(() => setError(false), 4000)
    }
  }

  return (
    <div className="deck">
      <header className="flex items-center justify-between">
        <div className="brand flex items-center">
          <img src="/logo.svg" alt="" />
          EBank<span>Cloud</span>
        </div>
        <div className="flex items-center">
          <div className="date flex items-center gap-2.5">
            <CalendarDays />
            {defense.date}
          </div>
          <button
            className="menu-button flex items-center gap-2.5"
            onClick={() => menu.current?.showModal()}
            aria-haspopup="dialog"
          >
            <LayoutGrid />
            Sommaire
          </button>
        </div>
      </header>
      <main ref={main} aria-label="Diapositives">
        <span className="sr-only" aria-live="polite">
          {page + 1} sur {titles.length} · {titles[page]}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={page}
            className={page === 0 || page === last ? 'hero' : 'content'}
            initial={{ opacity: 0, y: reduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduced ? 0 : -10 }}
            transition={{ duration: reduced ? 0 : 0.21 }}
          >
            <Slide index={page} checks={checks} setChecks={setChecks} restart={() => go(0)} />
          </motion.section>
        </AnimatePresence>
      </main>
      <footer className="flex items-center">
        <div className="count flex items-baseline tabular-nums">
          <strong>{number(page + 1)}</strong>
          <span>/</span>
          {titles.length}
        </div>
        <nav aria-label="Progression" className="flex items-center">
          {titles.map((title, i) => (
            <button
              key={title}
              title={title}
              aria-label={title}
              aria-current={page === i ? 'step' : undefined}
              className={i <= page ? 'reached' : ''}
              onClick={() => go(i)}
            />
          ))}
        </nav>
        <div className="controls flex items-center">
          <button className="prev" disabled={page === 0} onClick={() => go(page - 1)} aria-label="Précédent">
            <ArrowLeft />
            <span>Précédent</span>
          </button>
          <button className="primary" onClick={() => go(page === last ? 0 : page + 1)}>
            {page === last ? (
              <>
                Rejouer <RotateCcw />
              </>
            ) : (
              <>
                Suivant <ArrowRight />
              </>
            )}
          </button>
          <div className="screen">
            <button title={full ? 'Quitter le plein écran' : 'Plein écran'} onClick={toggleScreen}>
              {full ? <Minimize /> : <Maximize />}
            </button>
          </div>
        </div>
        {error && <div role="alert">Plein écran indisponible ici. Essayez la touche F11.</div>}
      </footer>
      <dialog
        ref={menu}
        aria-labelledby="summary"
        onClick={(e) => {
          if (e.target === menu.current) menu.current.close()
        }}
      >
        <div className="dialog-inner">
          <div className="flex items-center justify-between">
            <h2 id="summary">Sommaire</h2>
            <button onClick={() => menu.current?.close()} aria-label="Fermer">
              <X />
            </button>
          </div>
          {titles.map((name, i) => (
            <button
              key={name}
              className="jump"
              aria-current={page === i ? 'page' : undefined}
              onClick={() => go(i)}
            >
              <span>{number(i + 1)}</span>
              {name}
            </button>
          ))}
        </div>
      </dialog>
    </div>
  )
}
