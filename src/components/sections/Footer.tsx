import { useEffect, useRef, useState } from 'react'
import { closingWords, couple, hashtag, meta } from '../../config/wedding'
import { copyText, shareWhatsApp } from '../../lib/utils'
import { Grain, SoftBloom, Toast } from '../ui/Effects'
import { Reveal, Section } from '../ui'

export function Footer() {
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef(0)

  useEffect(() => {
    return () => window.clearTimeout(toastTimer.current)
  }, [])

  const notify = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  const shareText = `Assalamu'alaikum. Kami mengundang Anda ke pernikahan ${couple.bride.nickname} & ${couple.groom.nickname}. Berikut undangan digitalnya:`

  const share = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: meta.title,
          text: shareText,
          url: meta.siteUrl,
        })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    shareWhatsApp(shareText, meta.siteUrl)
  }

  const copyLink = async () => {
    const ok = await copyText(meta.siteUrl)
    notify(ok ? 'Tautan undangan tersalin' : 'Gagal menyalin tautan')
  }

  return (
    <>
      <Section className="bg-cream-deep/45 pb-28">
        <SoftBloom />
        <Grain opacity={0.04} />
        <Reveal className="relative text-center">
          <p className="mx-auto max-w-md font-body text-[0.9rem] font-light leading-relaxed text-ink/70">
            {closingWords}
          </p>
          <p className="mt-8 font-arabic text-2xl leading-relaxed text-sage-deep">
            وَالسَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللّٰهِ وَبَرَكَاتُهُ
          </p>
          <p className="mt-2 font-body text-[0.74rem] tracking-[0.14em] text-muted">
            Wassalamu’alaikum Warahmatullahi Wabarakatuh
          </p>
          <p className="mt-10 font-body text-[0.66rem] font-bold uppercase tracking-[0.36em] text-muted">
            Kami yang berbahagia
          </p>
          <h2 className="mt-4 font-display text-5xl font-medium text-ink sm:text-6xl">
            {couple.bride.nickname} <span className="font-script text-5xl text-gold-deep">&</span>{' '}
            {couple.groom.nickname}
          </h2>
          {hashtag && (
            <p className="glass mt-6 inline-block rounded-full px-6 py-2 font-body text-[0.7rem] font-semibold uppercase tracking-[0.28em] text-sage-deep">
              {hashtag}
            </p>
          )}
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={share}
              className="btn-fluid inline-flex cursor-pointer items-center gap-2.5 rounded-full bg-ink px-8 py-3.5 font-body text-[0.76rem] font-semibold uppercase tracking-[0.16em] text-ivory hover:bg-sage-deep active:scale-[0.98]"
            >
              Bagikan Undangan
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="btn-fluid inline-flex cursor-pointer items-center gap-2 rounded-full border border-ink/15 bg-white/80 px-7 py-3.5 font-body text-[0.76rem] font-semibold uppercase tracking-[0.16em] text-ink hover:border-ink/40 active:scale-[0.98]"
            >
              Salin Tautan
            </button>
          </div>
        </Reveal>
      </Section>
      <footer className="border-t border-ink/10 bg-ivory/90 pt-7 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-center backdrop-blur-sm">
        <p className="font-body text-[0.7rem] tracking-wider text-muted">
          {couple.bride.nickname} & {couple.groom.nickname}
        </p>
        <p className="mt-2 font-body text-[0.55rem] uppercase tracking-widest text-muted/70">
          © {new Date().getFullYear()} Gentur Ariyadi Siddiq Permana Yakti
        </p>
      </footer>
      <Toast message={toast} />
    </>
  )
}
