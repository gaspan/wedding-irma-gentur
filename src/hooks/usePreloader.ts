import { useEffect, useState } from 'react'

interface PreloadAsset {
  src: string
  type: 'image' | 'audio'
}

interface PreloadState {
  ready: boolean
  progress: number // 0–100
}

/**
 * Preloads critical assets (images + audio) and reports progress.
 *
 * - Images are preloaded via `new Image()` with `fetchpriority: high`
 * - Audio is preloaded via `HTMLAudioElement` listening for `canplaythrough`
 * - Falls back to "ready" after TIMEOUT_MS to never block the user indefinitely
 */
const TIMEOUT_MS = 15_000

export function usePreloader(assets: PreloadAsset[]): PreloadState {
  const [loaded, setLoaded] = useState(0)
  const [ready, setReady] = useState(false)
  const total = assets.length

  useEffect(() => {
    if (total === 0) {
      setReady(true)
      return
    }

    let cancelled = false
    let count = 0

    const tick = () => {
      if (cancelled) return
      count++
      setLoaded(count)
      if (count >= total) {
        setReady(true)
      }
    }

    // Timeout fallback — never block the user forever
    const timer = window.setTimeout(() => {
      if (!cancelled) {
        setReady(true)
      }
    }, TIMEOUT_MS)

    const cleanups: (() => void)[] = []

    assets.forEach(({ src, type }) => {
      if (type === 'image') {
        const img = new Image()
        img.fetchPriority = 'high'
        img.onload = tick
        img.onerror = tick // count errors as "done" so we don't block
        img.src = src
        cleanups.push(() => {
          img.onload = null
          img.onerror = null
        })
      } else {
        // audio
        const audio = new Audio()
        audio.preload = 'auto'

        const done = () => {
          audio.removeEventListener('canplaythrough', done)
          audio.removeEventListener('error', done)
          tick()
        }
        audio.addEventListener('canplaythrough', done, { once: true })
        audio.addEventListener('error', done, { once: true })
        audio.src = src

        cleanups.push(() => {
          audio.removeEventListener('canplaythrough', done)
          audio.removeEventListener('error', done)
          audio.src = '' // stop loading
        })
      }
    })

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      cleanups.forEach((fn) => fn())
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- run once on mount

  return {
    ready,
    progress: total === 0 ? 100 : Math.round((loaded / total) * 100),
  }
}
