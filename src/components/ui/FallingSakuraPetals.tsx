import { useMemo, type CSSProperties } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { asset } from '../../lib/utils'

interface SakuraPetal {
  id: number
  left: number
  delay: number
  duration: number
  size: number
  opacity: number
  drift: number
  rotMid: number
  rotEnd: number
}

export function FallingSakuraPetals({ count = 16, show }: { count?: number; show: boolean }) {
  const { scrollY } = useScroll()
  const reducedMotion = useReducedMotion()
  const opacity = useTransform(scrollY, [40, 240], [0, 1])

  // Deterministic distribution + negative animation delays so petals drift naturally right away
  const petals = useMemo<SakuraPetal[]>(
    () =>
      Array.from({ length: count }, (_, i) => {
        const duration = 9 + ((i * 7) % 6)
        const slice = 100 / count
        const left = (i * slice + ((i * 19) % 11)) % 96 + 2
        const delay = -((i * 1.37) % duration)
        const size = 11 + ((i * 5) % 9)
        const petalOpacity = 0.28 + ((i * 11) % 28) / 100
        const drift = ((i % 2 === 0 ? 1 : -1) * (24 + ((i * 13) % 44)))
        const rotMid = (i % 2 === 0 ? 1 : -1) * (90 + ((i * 23) % 90))
        const rotEnd = rotMid * 1.85

        return {
          id: i,
          left,
          delay,
          duration,
          size,
          opacity: petalOpacity,
          drift,
          rotMid,
          rotEnd,
        }
      }),
    [count],
  )

  if (!show || reducedMotion) return null

  return (
    <motion.div
      aria-hidden
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-[2] overflow-hidden"
    >
      {petals.map((p) => (
        <img
          key={p.id}
          src={asset('sakura-petal.svg')}
          alt=""
          draggable={false}
          className="absolute top-0 animate-sakura-fall select-none will-change-transform"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              '--petal-opacity': p.opacity,
              '--drift': `${p.drift}px`,
              '--rot-mid': `${p.rotMid}deg`,
              '--rot-end': `${p.rotEnd}deg`,
            } as CSSProperties
          }
        />
      ))}
    </motion.div>
  )
}
