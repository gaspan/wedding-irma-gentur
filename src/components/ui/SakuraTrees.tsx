import { useEffect, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { asset } from '../../lib/utils'

const LEFT_MASK =
  'radial-gradient(ellipse 92% 86% at 0% 100%, #000 32%, rgb(0 0 0 / 0.55) 62%, transparent 94%)'
const RIGHT_MASK =
  'radial-gradient(ellipse 92% 86% at 100% 100%, #000 32%, rgb(0 0 0 / 0.55) 62%, transparent 94%)'

export function SakuraTrees({ show }: { show: boolean }) {
  const { scrollY } = useScroll()
  const reducedMotion = useReducedMotion()
  const [vh, setVh] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight))

  useEffect(() => {
    const onResize = () => setVh(window.innerHeight)
    window.addEventListener('resize', onResize, { passive: true })
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Muncul perlahan dari bawah selama 1 layar scroll, lalu menetap di tepi sudut
  const y = useTransform(scrollY, [0, vh * 0.9], [reducedMotion ? '0%' : '100%', '0%'])
  const opacity = useTransform(scrollY, [0, vh * 0.45], [reducedMotion ? 1 : 0, 1])

  if (!show) return null

  return (
    <motion.div
      aria-hidden
      style={{ opacity }}
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      <div className="absolute inset-0 opacity-24 sm:opacity-32">
        <motion.img
          src={asset('sakura_left.webp')}
          alt=""
          draggable={false}
          style={{
            y,
            maskImage: LEFT_MASK,
            WebkitMaskImage: LEFT_MASK,
          }}
          className="absolute -bottom-2 -left-8 aspect-square h-[min(52vw,36dvh)] w-[min(52vw,36dvh)] max-w-none object-contain object-bottom select-none sm:bottom-0 sm:left-0 sm:h-[min(42vw,46dvh)] sm:w-[min(42vw,46dvh)] lg:h-[min(36vw,52dvh)] lg:w-[min(36vw,52dvh)]"
        />
        <motion.img
          src={asset('sakura_right.webp')}
          alt=""
          draggable={false}
          style={{
            y,
            maskImage: RIGHT_MASK,
            WebkitMaskImage: RIGHT_MASK,
          }}
          className="absolute -bottom-2 -right-8 aspect-square h-[min(52vw,36dvh)] w-[min(52vw,36dvh)] max-w-none object-contain object-bottom select-none sm:bottom-0 sm:right-0 sm:h-[min(42vw,46dvh)] sm:w-[min(42vw,46dvh)] lg:h-[min(36vw,52dvh)] lg:w-[min(36vw,52dvh)]"
        />
      </div>
    </motion.div>
  )
}
