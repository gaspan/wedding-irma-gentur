import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'

const ITEMS = [
  { id: 'mempelai', label: 'Mempelai' },
  { id: 'acara', label: 'Acara' },
  { id: 'galeri', label: 'Galeri' },
  { id: 'gift', label: 'Gift' },
  { id: 'ucapan', label: 'Ucapan' },
] as const

export function NavBar({ show }: { show: boolean }) {
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => {
    if (!show) return

    let raf = 0
    const updateActive = () => {
      raf = 0
      const threshold = window.innerHeight * 0.42
      let current: string | null = null
      for (const item of ITEMS) {
        const el = document.getElementById(item.id)
        if (!el) continue
        if (el.getBoundingClientRect().top <= threshold) {
          current = item.id
        }
      }
      setActiveId((prev) => (prev === current ? prev : current))
    }

    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(updateActive)
    }

    updateActive()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [show])

  if (!show) return null

  const go = (id: string) => {
    setActiveId(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <motion.nav
      aria-label="Navigasi undangan"
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.8, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))]"
    >
      <div className="glass-strong mx-auto flex max-w-md items-center justify-around gap-1 rounded-full p-1.5">
        {ITEMS.map((item) => {
          const active = activeId === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => go(item.id)}
              aria-current={active ? 'location' : undefined}
              className={`btn-fluid min-h-[38px] flex-1 cursor-pointer rounded-full px-2 py-2 font-body text-[0.66rem] font-semibold uppercase tracking-[0.12em] active:scale-95 ${
                active
                  ? 'bg-ink text-ivory shadow-sm'
                  : 'text-ink/70 hover:bg-sage-light/45 hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </div>
    </motion.nav>
  )
}

export function MusicToggle({
  show,
  playing,
  onToggle,
}: {
  show: boolean
  playing: boolean
  onToggle: () => void
}) {
  if (!show) return null
  return (
    <motion.button
      type="button"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 1, type: 'spring', stiffness: 260, damping: 18 }}
      onClick={onToggle}
      aria-label={playing ? 'Jeda musik' : 'Putar musik'}
      aria-pressed={playing}
      className={`btn-fluid glass-strong fixed bottom-[calc(4.25rem+max(0.9rem,env(safe-area-inset-bottom)))] right-4 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full hover:scale-105 active:scale-95 sm:right-6 ${
        playing ? 'ring-2 ring-gold/30' : ''
      }`}
    >
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-full bg-ink text-ivory ${playing ? 'animate-vinyl' : ''}`}
      >
        <span className="h-2 w-2 rounded-full bg-gold-light" />
        <span className="absolute h-8 w-8 rounded-full border border-white/20" />
      </span>
      {!playing && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-sage-deep text-white">
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      )}
    </motion.button>
  )
}
