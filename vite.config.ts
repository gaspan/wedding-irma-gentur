import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "frame-src https://www.google.com https://maps.google.com",
  "connect-src 'self' https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const MAX_DEV_POST_BYTES = 4096

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

function readBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let total = 0
    req.on('data', (chunk: Buffer) => {
      total += chunk.length
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function createGuestbookMiddleware(guestbookUrl: string) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const pathname = req.url?.split('?')[0]
    if (pathname !== '/api/guestbook') return next()

    if (!guestbookUrl) {
      return sendJson(res, 500, {
        status: 'error',
        error: 'GUESTBOOK_URL belum diset di file .env untuk pengujian lokal.',
      })
    }

    if (req.method === 'GET') {
      try {
        const upstream = await fetch(guestbookUrl, {
          method: 'GET',
          redirect: 'follow',
          signal: AbortSignal.timeout(10_000),
        })
        const text = await upstream.text()
        if (!upstream.ok || text.trimStart().startsWith('<')) {
          return sendJson(res, 502, { status: 'error', error: 'Server ucapan sedang sibuk.' })
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(text)
      } catch {
        sendJson(res, 504, { status: 'error', error: 'Koneksi ke server ucapan timeout.' })
      }
      return
    }

    if (req.method === 'POST') {
      try {
        const raw = await readBody(req, MAX_DEV_POST_BYTES)
        const parsed = JSON.parse(raw) as Record<string, unknown>
        if (typeof parsed.website === 'string' && parsed.website.trim().length > 0) {
          return sendJson(res, 400, { status: 'error', error: 'Permintaan ditolak oleh filter keamanan.' })
        }
        const upstream = await fetch(guestbookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            nama: parsed.nama,
            kehadiran: parsed.kehadiran,
            ucapan: parsed.ucapan,
            ip: '127.0.0.1',
            userAgent: parsed.userAgent ?? req.headers['user-agent'] ?? '',
            deviceInfo: parsed.deviceInfo ?? 'Desktop',
            location: 'Local Dev',
          }),
          redirect: 'follow',
          signal: AbortSignal.timeout(10_000),
        })
        const text = await upstream.text()
        if (!upstream.ok || text.trimStart().startsWith('<')) {
          return sendJson(res, 502, { status: 'error', error: 'Server ucapan gagal merespons.' })
        }
        return sendJson(res, 200, {
          status: 'ok',
          timestamp: new Date().toISOString(),
        })
      } catch (err) {
        if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
          return sendJson(res, 413, { status: 'error', error: 'Ukuran permintaan terlalu besar.' })
        }
        return sendJson(res, 400, { status: 'error', error: 'Gagal memproses permintaan.' })
      }
    }

    res.setHeader('Allow', 'GET, POST')
    return sendJson(res, 405, { status: 'error', error: 'Method tidak diizinkan.' })
  }
}

function guestbookDevProxyPlugin(guestbookUrl: string): Plugin {
  const middleware = createGuestbookMiddleware(guestbookUrl)
  return {
    name: 'guestbook-dev-proxy',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

function cspPlugin(): Plugin {
  return {
    name: 'inject-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const meta = `    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />\n`
      return html.replace('    <meta name="referrer"', `${meta}    <meta name="referrer"`)
    },
  }
}

// Untuk domain custom (walimahirmagentur.web.id) / user-site, pakai '/'.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const devGuestbookUrl = env.GUESTBOOK_URL || ''

  return {
    base: '/',
    plugins: [react(), tailwindcss(), cspPlugin(), guestbookDevProxyPlugin(devGuestbookUrl)],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('framer-motion') || id.includes('motion-dom')) return 'motion'
            if (id.includes('@supabase')) return 'supabase'
          },
        },
      },
    },
  }
})
