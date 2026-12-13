import type { GuestbookEntry, GuestbookInput, Kehadiran } from '../types'
import { relativeTime } from './utils'

export const GUESTBOOK_ENDPOINT =
  (import.meta.env.VITE_GUESTBOOK_ENDPOINT as string | undefined) || '/api/guestbook'

const TIMEOUT_MS = 15000
const VALID_KEHADIRAN: ReadonlySet<string> = new Set<Kehadiran>(['Hadir', 'Tidak Hadir', 'Ragu-ragu'])

function withTimeout() {
  const c = new AbortController()
  const t = window.setTimeout(() => c.abort(), TIMEOUT_MS)
  return { signal: c.signal, done: () => window.clearTimeout(t) }
}

function stripUnsafe(s: string, allowNewlines = false) {
  const noZeroWidth = s.replace(/[\u200B-\u200D\uFEFF]/g, '')
  return noZeroWidth.replace(/\p{Cc}/gu, (ch) => {
    if (allowNewlines && (ch === '\n' || ch === '\r' || ch === '\t')) return ch
    return allowNewlines ? '' : ' '
  })
}

function clean(v: unknown, max: number, allowNewlines = false) {
  return stripUnsafe(String(v ?? ''), allowNewlines).trim().slice(0, max)
}

function normalizeKehadiran(v: unknown): string {
  const s = clean(v, 20).toLowerCase()
  if (s.startsWith('hadir')) return 'Hadir'
  if (s.startsWith('tidak')) return 'Tidak Hadir'
  if (s.startsWith('ragu')) return 'Ragu-ragu'
  return clean(v, 20) || '-'
}

function isHiddenRow(r: Record<string, unknown>): boolean {
  const raw = r.is_hidden ?? r.isHidden ?? r.hidden
  if (raw == null || String(raw).trim() === '') return false
  const v = String(raw).trim().toLowerCase()
  return v === 'y' || v === 'yes' || v === 'ya' || v === 'true' || v === '1'
}

function normalizeEntry(r: Record<string, unknown>): GuestbookEntry | null {
  if (isHiddenRow(r)) return null
  const nama = clean(r.nama ?? r.name, 50)
  const ucapan = clean(r.ucapan ?? r.message, 500, true)
  if (!nama || !ucapan) return null
  return {
    timestamp: clean(r.timestamp ?? r.created_at ?? new Date().toISOString(), 40),
    nama,
    kehadiran: normalizeKehadiran(r.kehadiran ?? r.attendance),
    ucapan,
  }
}

function timeOf(e: GuestbookEntry) {
  return guestTimestampMs(e.timestamp)
}

export function guestTimestampMs(ts: string) {
  const direct = Date.parse(ts)
  if (!Number.isNaN(direct)) return direct
  const fixed = Date.parse(ts.replace(' ', 'T'))
  return Number.isNaN(fixed) ? 0 : fixed
}

export function formatGuestTime(ts: string) {
  const ms = guestTimestampMs(ts)
  if (!ms) return ts.slice(0, 20)
  return relativeTime(new Date(ms).toISOString())
}

async function readErrorMessage(res: Response): Promise<string | null> {
  try {
    const json = (await res.json()) as { error?: unknown; message?: unknown }
    const msg = json?.error ?? json?.message
    return typeof msg === 'string' && msg.trim() ? msg.trim() : null
  } catch {
    return null
  }
}

export async function fetchGuestbook(bypassBrowserCache = false): Promise<GuestbookEntry[]> {
  const { signal, done } = withTimeout()
  try {
    const res = await fetch(GUESTBOOK_ENDPOINT, {
      method: 'GET',
      signal,
      cache: bypassBrowserCache ? 'reload' : 'default',
    })
    if (!res.ok) {
      const msg = await readErrorMessage(res)
      throw new Error(msg || `HTTP ${res.status}`)
    }
    const json: unknown = await res.json()
    const raw = Array.isArray(json)
      ? json
      : Array.isArray((json as { data?: unknown }).data)
        ? (json as { data: unknown[] }).data
        : []
    return (raw as Record<string, unknown>[])
      .map(normalizeEntry)
      .filter((e): e is GuestbookEntry => e !== null)
      .sort((a, b) => timeOf(b) - timeOf(a))
  } finally {
    done()
  }
}

export function detectDevice() {
  const ua = navigator.userAgent || ''
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'Tablet'
  if (/mobi|android|iphone|ipod|phone/i.test(ua)) return 'Mobile'
  return window.innerWidth < 768 ? 'Mobile' : 'Desktop'
}

export async function postGuestbook(input: GuestbookInput): Promise<GuestbookEntry> {
  if (input.website && input.website.trim().length > 0) {
    throw new Error('Permintaan ditolak oleh filter keamanan.')
  }
  const nama = clean(input.nama, 50)
  const ucapan = clean(input.ucapan, 500, true)
  if (!nama || !ucapan || !VALID_KEHADIRAN.has(input.kehadiran)) {
    throw new Error('validation')
  }

  const payload = {
    nama,
    kehadiran: input.kehadiran as Kehadiran,
    ucapan,
    website: '',
    userAgent: clean(input.userAgent ?? navigator.userAgent ?? '', 300),
    deviceInfo: clean(input.deviceInfo ?? detectDevice(), 40),
  }

  const { signal, done } = withTimeout()
  try {
    const res = await fetch(GUESTBOOK_ENDPOINT, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const msg = await readErrorMessage(res)
      if (res.status === 429) {
        throw new Error(msg || 'Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.')
      }
      throw new Error(msg || `HTTP ${res.status}`)
    }

    const text = await res.text()
    let serverTimestamp = new Date().toISOString()
    if (text) {
      try {
        const json = JSON.parse(text) as {
          status?: string
          error?: string
          message?: string
          timestamp?: string
        }
        if (json && (json.error || json.status === 'error')) {
          throw new Error(json.error || json.message || 'Server menolak permintaan.')
        }
        if (typeof json?.timestamp === 'string' && json.timestamp) {
          serverTimestamp = json.timestamp
        }
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e
      }
    }

    return {
      timestamp: serverTimestamp,
      nama,
      kehadiran: payload.kehadiran,
      ucapan,
    }
  } finally {
    done()
  }
}
