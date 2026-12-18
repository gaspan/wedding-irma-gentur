import { useRef, useState } from 'react'
import { gift } from '../../config/wedding'
import { asset, copyText } from '../../lib/utils'
import { EnvelopeIllustration } from '../illustrations'
import { Grain, SoftBloom, Toast } from '../ui/Effects'
import { Reveal, Section, SectionTitle } from '../ui'

function BankCard({
  bank,
  number,
  holder,
  onCopied,
}: {
  bank: string
  number: string
  holder: string
  onCopied: (msg: string) => void
}) {
  return (
    <div className="glass rounded-[1.8rem] p-6 text-left">
      <div className="flex items-center justify-between">
        <span className="font-display text-2xl font-medium text-ink">{bank}</span>
        <EnvelopeIllustration className="h-7 w-auto text-gold-deep/60" />
      </div>
      <p className="mt-3 font-body text-lg font-bold tracking-[0.08em] text-ink tabular-nums break-all">
        {number}
      </p>
      <p className="mt-1 font-body text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-muted">
        {holder}
      </p>
      <button
        onClick={async () => {
          const ok = await copyText(number)
          onCopied(ok ? 'Nomor rekening tersalin' : 'Gagal menyalin')
        }}
        className="btn-fluid mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/80 py-3 font-body text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-ink hover:bg-ink hover:text-ivory active:scale-[0.98]"
      >
        Salin Nomor
      </button>
    </div>
  )
}

export function Gift() {
  const [toast, setToast] = useState<string | null>(null)
  const [broken, setBroken] = useState(false)
  const toastTimer = useRef(0)
  const qrSrc = asset(gift.qrisImage)

  const notify = (msg: string) => {
    setToast(msg)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2200)
  }

  return (
    <Section id="gift" className="bg-cream-deep/45">
      <SoftBloom />
      <Grain opacity={0.04} />
      <Reveal>
        <SectionTitle overline="Tanda Kasih" title="Wedding Gift" desc={gift.note} />
      </Reveal>

      <Reveal delay={0.08}>
        <div className="glass-strong relative mx-auto mt-10 max-w-sm rounded-[2.2rem] p-6 text-center sm:p-7">
          <div className="mb-4 flex items-center justify-center gap-2 text-gold-deep/75">
            <EnvelopeIllustration className="h-6 w-auto" />
          </div>

          <div className="overflow-hidden rounded-[1.5rem] border border-gold/20 bg-white p-4 shadow-[0_12px_32px_-20px_rgb(140_115_64/0.35)]">
            {broken ? (
              <p className="px-4 py-10 font-body text-[0.82rem] text-muted">
                QRIS belum tersedia. Letakkan file di <code>public/{gift.qrisImage}</code>
              </p>
            ) : (
              <img
                src={qrSrc}
                alt={gift.qrisLabel}
                loading="lazy"
                onError={() => setBroken(true)}
                className="aspect-square w-full rounded-xl object-contain"
              />
            )}
          </div>

          <p className="mt-5 font-body text-[0.68rem] font-bold uppercase tracking-[0.26em] text-gold-deep">
            {gift.qrisLabel}
          </p>
          <p className="mt-1.5 font-body text-[0.82rem] font-light leading-relaxed text-muted">
            Pindai atau simpan gambar melalui m-Banking &amp; e-Wallet apa pun
          </p>

          {!broken && (
            <a
              href={qrSrc}
              download="QRIS-Irma-Gentur.png"
              onClick={() => notify('QRIS disimpan')}
              className="btn-fluid mt-5 inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-ink px-6 py-3.5 font-body text-[0.74rem] font-semibold uppercase tracking-[0.16em] text-ivory hover:bg-sage-deep active:scale-[0.98]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M12 3v12m0 0l-4-4m4 4l4-4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Simpan QRIS
            </a>
          )}
        </div>
      </Reveal>

      {gift.banks.length > 0 && (
        <div className="mx-auto mt-6 grid max-w-2xl gap-4 sm:grid-cols-2">
          {gift.banks.map((b, i) => (
            <Reveal key={b.bank + b.number} delay={i * 0.08}>
              <BankCard bank={b.bank} number={b.number} holder={b.holder} onCopied={notify} />
            </Reveal>
          ))}
        </div>
      )}

      <Toast message={toast} />
    </Section>
  )
}
