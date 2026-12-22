import { createServer } from 'node:http'
import { readdir, readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const port = Number(process.env.SEEDBANK_PORT || 4173)
const files = new Map([
  ['/', ['workbench/index.html', 'text/html']],
  ['/styles.css', ['workbench/styles.css', 'text/css']],
  ['/app.js', ['workbench/app.js', 'text/javascript']],
  ['/markdown.js', ['node_modules/markdown-it/dist/markdown-it.min.js', 'text/javascript']],
])
const images = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }

// Only discover public notebooks. Never map an arbitrary request path onto the disk.
async function catalog(dir = '', result = new Map()) {
  for (const entry of await readdir(join(root, dir), { withFileTypes: true })) {
    const name = entry.name
    if (name.startsWith('.') || /^(private|node_modules)$|\.private\./i.test(name)) continue
    const path = dir ? dir + '/' + name : name
    if (entry.isDirectory()) {
      if (dir || ['me', 'world', 'conversations'].includes(name)) await catalog(path, result)
    } else if (entry.isFile() && (dir || ['README.md', 'AGENTS.md'].includes(name))) {
      if (/\.(md|txt)$/i.test(name)) result.set(path, 'text')
      else if (/\.(png|jpe?g|webp)$/i.test(name)) result.set(path, images[name.split('.').pop().toLowerCase()])
    }
  }
  return result
}

async function snapshot(entries) {
  return Promise.all([...entries].map(async ([path, type]) => {
    if (type !== 'text') return { path, type }
    const file = join(root, path)
    const [text, info] = await Promise.all([readFile(file, 'utf8'), stat(file)])
    return { path, type, text: text.replaceAll('\r\n', '\n'), modified: info.mtimeMs }
  }))
}

const server = createServer(async (req, res) => {
  res.setHeader('X-Seedbank', 'workbench')
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-cache')
  function send(status, content, mime = 'text/plain') {
    res.writeHead(status, { 'Content-Type': mime.startsWith('image/') ? mime : mime + '; charset=utf-8' })
    res.end(content)
  }
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return send(403, '仅限本机访问')
  if (!['GET', 'HEAD'].includes(req.method)) return send(405, '只读')
  try {
    const url = new URL(req.url, 'http://127.0.0.1')
    const item = files.get(url.pathname)
    if (item) return send(200, await readFile(join(root, item[0])), item[1])
    if (url.pathname === '/index.json') {
      res.setHeader('Cache-Control', 'no-store')
      return send(200, JSON.stringify(await snapshot(await catalog())), 'application/json')
    }
    if (url.pathname === '/image') {
      const path = url.searchParams.get('path')
      const mime = (await catalog()).get(path)
      if (mime?.startsWith('image/')) return send(200, await readFile(join(root, path)), mime)
    }
    send(404, '未找到文件')
  } catch (err) {
    console.error(err.message)
    send(500, '读取文件失败，请检查工作台终端。')
  }
})

server.on('error', async err => {
  if (err.code === 'EADDRINUSE' && process.argv.includes('--open')) {
    const existing = await fetch(address, { signal: AbortSignal.timeout(1500), redirect: 'error' }).catch(() => null)
    if (existing?.headers.get('X-Seedbank') === 'workbench') return show()
  }
  console.error(err.code === 'EADDRINUSE' ? '端口已被占用，请检查已启动的工作台或设置 SEEDBANK_PORT。' : err.message)
  process.exitCode = 1
})
const address = 'http://127.0.0.1:' + port
function show() {
  console.log('Seedbank  ' + address)
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    spawn('explorer.exe', [address], { windowsHide: true, stdio: 'ignore' })
      .on('error', () => console.log('Open ' + address + ' in your browser.'))
  }
}
server.listen(port, '127.0.0.1', show)
