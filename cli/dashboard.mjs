import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'

const mime = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }

function launch(url) {
  const program = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open'
  const browser = spawn(program, [url], { stdio: 'ignore', windowsHide: true })
  browser.on('error', () => console.error('Open the printed URL in a local browser.'))
  browser.unref()
}

export function dashboard(view, noBrowser) {
  const dir = new URL('../dist/', import.meta.url)
  const token = '/' + randomBytes(24).toString('hex') + '/'
  const payload = JSON.stringify(view).replaceAll('<', '\\u003c')
  const html = readFileSync(new URL('index.html', dir), 'utf8').replace('</head>', () =>
    `<script type="application/json" id="local-review">${payload}</script></head>`)
  // Requests can only name built app assets. No repository or state directory is served.
  const assets = new Map()
  for (const name of ['mark.svg', ...readdirSync(new URL('assets/', dir)).map(file => 'assets/' + file)]) {
    if (mime[extname(name)]) assets.set('/' + name, { type: mime[extname(name)], body: readFileSync(new URL(name, dir)) })
  }
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'")
    if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + server.address().port) {
      return res.writeHead(403).end()
    }
    const file = req.url === token ? { type: 'text/html; charset=utf-8', body: html } : assets.get(req.url)
    if (!file) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': file.type }).end(file.body)
  })
  server.listen(0, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}${token}`
    console.log('Local review:', url)
    console.log('This snapshot link expires in 15 minutes. Press Ctrl+C to close the server.')
    if (!noBrowser) launch(url)
  })
  setTimeout(() => server.close(), 15 * 60 * 1000).unref()
}
