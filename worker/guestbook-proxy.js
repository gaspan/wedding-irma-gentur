/**
 * Cloudflare Worker Proxy untuk Google Apps Script Guestbook (/api/guestbook)
 *
 * Fitur & Guard Charge (100% Cloudflare Free Plan):
 * - GET: Edge cache 20 detik (s-maxage=20) + browser cache 10 detik (max-age=10)
 *   menggunakan key kanonik agar ratusan tamu bersamaan hanya memicu ~1 hit/20s ke Apps Script.
 * - POST: Validasi method, Origin, ukuran payload (<= 4 KB), honeypot & field schema
 *   sebelum menyentuh Google Apps Script; deteksi GeoIP gratis lewat CF-Connecting-IP & request.cf.
 * - Timeout upstream 10 detik dan deteksi error HTML/429 dari Apps Script (tidak pernah silent failure).
 *
 * Environment Variables / Secrets (di Cloudflare Dashboard -> Worker -> Settings -> Variables and Secrets):
 * - GUESTBOOK_URL (wajib): URL deployment Web App Google Apps Script (.../exec)
 * - ALLOWED_ORIGIN (opsional): daftar origin dipisah koma, default "https://walimahirmagentur.web.id"
 */

const DEFAULT_ALLOWED_ORIGINS = ['https://walimahirmagentur.web.id', 'https://www.walimahirmagentur.web.id']
const VALID_KEHADIRAN = new Set(['Hadir', 'Tidak Hadir', 'Ragu-ragu'])
const MAX_POST_BYTES = 4096
const UPSTREAM_TIMEOUT_MS = 10_000
const EDGE_CACHE_TTL_SEC = 20
const BROWSER_CACHE_TTL_SEC = 10

function stripUnsafe(value, allowNewlines = false) {
  const noZeroWidth = String(value ?? '').replace(/[\u200B-\u200D\uFEFF]/g, '')
  return noZeroWidth.replace(/\p{Cc}/gu, (ch) => {
    if (allowNewlines && (ch === '\n' || ch === '\r' || ch === '\t')) return ch
    return allowNewlines ? '' : ' '
  })
}

function cleanText(value, maxLen, allowNewlines = false) {
  return stripUnsafe(value, allowNewlines).trim().slice(0, maxLen)
}

function detectDeviceFromUa(ua) {
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'Tablet'
  if (/mobi|android|iphone|ipod|phone/i.test(ua)) return 'Mobile'
  return 'Desktop'
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  })
}

function getAllowedOrigins(env) {
  if (!env.ALLOWED_ORIGIN) return new Set(DEFAULT_ALLOWED_ORIGINS)
  return new Set(
    String(env.ALLOWED_ORIGIN)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  )
}

function canonicalCacheKey(requestUrl) {
  return new Request(`${requestUrl.origin}/api/guestbook`, { method: 'GET' })
}

function extractLocation(cf) {
  if (!cf || typeof cf !== 'object') return 'Unknown'
  const parts = [cf.city, cf.region, cf.country]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean)
  return parts.length ? parts.join(', ').slice(0, 100) : 'Unknown'
}

async function handleGet(cacheKey, guestbookUrl, ctx) {
  const cache = caches.default
  const cached = await cache.match(cacheKey)
  if (cached) {
    const headers = new Headers(cached.headers)
    headers.set('X-Cache', 'HIT')
    headers.set('X-Content-Type-Options', 'nosniff')
    return new Response(cached.body, { status: cached.status, headers })
  }

  let upstream
  try {
    upstream = await fetch(guestbookUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    return jsonResponse({ status: 'error', error: 'Koneksi ke server ucapan timeout.' }, 504)
  }

  const rawText = await upstream.text()
  const trimmed = rawText.trimStart()

  if (!upstream.ok || trimmed.startsWith('<')) {
    const status = upstream.status === 429 ? 429 : 502
    return jsonResponse({ status: 'error', error: 'Server ucapan sedang sibuk. Coba lagi sebentar.' }, status)
  }

  try {
    JSON.parse(rawText)
  } catch {
    return jsonResponse({ status: 'error', error: 'Format respons server ucapan tidak valid.' }, 502)
  }

  const response = new Response(rawText, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${BROWSER_CACHE_TTL_SEC}, s-maxage=${EDGE_CACHE_TTL_SEC}`,
      'X-Cache': 'MISS',
      'X-Content-Type-Options': 'nosniff',
    },
  })

  ctx.waitUntil(cache.put(cacheKey, response.clone()))
  return response
}

async function handlePost(request, cacheKey, guestbookUrl, ctx) {
  const contentLength = request.headers.get('Content-Length')
  if (contentLength !== null && Number(contentLength) > MAX_POST_BYTES) {
    return jsonResponse({ status: 'error', error: 'Ukuran permintaan terlalu besar.' }, 413)
  }

  const rawBody = await request.text()
  if (new TextEncoder().encode(rawBody).length > MAX_POST_BYTES) {
    return jsonResponse({ status: 'error', error: 'Ukuran permintaan terlalu besar.' }, 413)
  }

  let parsed
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    return jsonResponse({ status: 'error', error: 'Payload JSON tidak valid.' }, 400)
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return jsonResponse({ status: 'error', error: 'Format data tidak valid.' }, 400)
  }

  if (typeof parsed.website === 'string' && parsed.website.trim().length > 0) {
    return jsonResponse({ status: 'error', error: 'Permintaan ditolak oleh filter keamanan.' }, 400)
  }

  const nama = cleanText(parsed.nama, 50)
  const ucapan = cleanText(parsed.ucapan, 500, true)
  const kehadiran = cleanText(parsed.kehadiran, 20)

  if (!nama || !ucapan || !VALID_KEHADIRAN.has(kehadiran)) {
    return jsonResponse({ status: 'error', error: 'Nama, kehadiran, dan ucapan wajib diisi dengan benar.' }, 400)
  }

  const userAgent = cleanText(request.headers.get('User-Agent') || parsed.userAgent || '', 300)
  const deviceInfo = cleanText(parsed.deviceInfo || detectDeviceFromUa(userAgent), 40)
  const ip = cleanText(request.headers.get('CF-Connecting-IP') || 'Unknown', 45) || 'Unknown'
  const location = extractLocation(request.cf)

  const payload = {
    nama,
    kehadiran,
    ucapan,
    ip,
    userAgent,
    deviceInfo,
    location,
  }

  let upstream
  try {
    upstream = await fetch(guestbookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    return jsonResponse({ status: 'error', error: 'Koneksi timeout saat mengirim ucapan.' }, 504)
  }

  const text = await upstream.text()
  const trimmed = text.trimStart()

  if (upstream.status === 429 || /too many|terlalu banyak/i.test(text)) {
    return jsonResponse({ status: 'error', error: 'Server sedang padat. Mohon coba beberapa detik lagi.' }, 429)
  }

  if (!upstream.ok || trimmed.startsWith('<')) {
    return jsonResponse({ status: 'error', error: 'Server ucapan gagal merespons. Coba lagi sebentar.' }, 502)
  }

  if (trimmed) {
    try {
      const json = JSON.parse(trimmed)
      if (json && (json.error || json.status === 'error')) {
        return jsonResponse(
          { status: 'error', error: String(json.error || json.message || 'Server menolak permintaan.') },
          400,
        )
      }
    } catch {
      // Apps Script kadang mengembalikan teks polos sukses; abaikan jika bukan JSON error
    }
  }

  ctx.waitUntil(caches.default.delete(cacheKey))

  return jsonResponse({
    status: 'ok',
    timestamp: new Date().toISOString(),
    nama,
    kehadiran,
    ucapan,
  })
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'POST') {
      return jsonResponse({ status: 'error', error: 'Method tidak diizinkan.' }, 405, {
        Allow: 'GET, POST',
      })
    }

    const requestUrl = new URL(request.url)
    const origin = request.headers.get('Origin')
    const allowedOrigins = getAllowedOrigins(env)

    if (origin && origin !== requestUrl.origin && !allowedOrigins.has(origin)) {
      return jsonResponse({ status: 'error', error: 'Origin tidak diizinkan.' }, 403)
    }

    const guestbookUrl = env.GUESTBOOK_URL
    if (!guestbookUrl) {
      return jsonResponse({ status: 'error', error: 'GUESTBOOK_URL belum dikonfigurasi pada Worker.' }, 500)
    }

    const cacheKey = canonicalCacheKey(requestUrl)

    if (request.method === 'GET') {
      return handleGet(cacheKey, guestbookUrl, ctx)
    }

    return handlePost(request, cacheKey, guestbookUrl, ctx)
  },
}
