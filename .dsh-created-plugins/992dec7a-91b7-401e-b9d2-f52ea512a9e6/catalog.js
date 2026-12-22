/**
 * Read-only Seedbank index. Only a fixed public set of Markdown, text and
 * raster-image files is ever opened. Requests never supply a filesystem path.
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { join, posix } from 'node:path'

export const ROOT = 'D:/my-projects/seedbank'
const TEXT = /\.(md|txt)$/i
const IMAGE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }
// AGENTS.md is tooling guidance for agents, not Seedbank material; it is not indexed.
const ROOT_FILES = new Set(['README.md'])
const ROOT_DIRS = new Set(['me', 'world', 'conversations'])

/** Resolve a relative Markdown link without leaving the indexed file set. */
export function resolveLink(from, target) {
  if (!from || typeof target !== 'string' || !target) return undefined
  let href = target.trim()
  if (href.startsWith('<') && href.endsWith('>')) href = href.slice(1, -1)
  if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('#') || href.startsWith('/')) return undefined
  const split = href.search(/[?#]/)
  const pathPart = split < 0 ? href : href.slice(0, split)
  if (!pathPart) return undefined
  try { href = decodeURIComponent(pathPart) } catch { /* keep the literal */ }
  const path = posix.normalize(posix.join(posix.dirname(from), href.replace(/\\/g, '/')))
  if (path.startsWith('../') || path === '..' || path.startsWith('/')) return undefined
  return path
}

/**
 * Walk the existing public material. The private tree, tooling directories,
 * dotfiles and private drafts are never traversed. Symlinks are not followed.
 */
export async function catalog(root = ROOT) {
  const result = new Map()
  const skipped = []
  const add = (path, info) => {
    if (info.isFile() && (TEXT.test(path) || /\.(png|jpe?g|webp)$/i.test(path))) {
      result.set(path, TEXT.test(path) ? 'text' : IMAGE[path.split('.').pop().toLowerCase()])
    } else if (!info.isFile() && !info.isDirectory()) skipped.push(path)
  }
  const walk = async (dir) => {
    let entries
    try { entries = await readdir(join(root, dir), { withFileTypes: true }) }
    catch (error) {
      if (!dir) throw error
      skipped.push(dir)
      return
    }
    entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
    for (const entry of entries) {
      const name = entry.name
      if (name.startsWith('.') || /^(private|node_modules)$|\.private\./i.test(name)) continue
      const path = dir ? dir + '/' + name : name
      if (entry.isDirectory()) {
        if (dir || ROOT_DIRS.has(name)) await walk(path)
      } else if (!dir) {
        if (ROOT_FILES.has(name)) add(path, entry)
      } else add(path, entry)
    }
  }
  await walk('')
  return { files: result, skipped: [...new Set(skipped)].sort() }
}

/** Read the bytes of an indexed image only; the caller receives no arbitrary-path read. */
export async function readImage(path, files, root = ROOT) {
  const mime = files.get(path)
  if (!mime || !mime.startsWith('image/')) return undefined
  return { mime, bytes: await readFile(join(root, ...path.split('/'))) }
}

export async function snapshot(root = ROOT) {
  const { files, skipped } = await catalog(root)
  const entries = await Promise.all([...files].map(async ([path, type]) => {
    try {
      const file = join(root, ...path.split('/'))
      if (type !== 'text') return { path, type, modified: (await stat(file)).mtimeMs }
      const [text, info] = await Promise.all([readFile(file, 'utf8'), stat(file)])
      return { path, type, text: text.replaceAll('\r\n', '\n'), modified: info.mtimeMs }
    } catch {
      return { path, type, skipped: true }
    }
  }))
  return { entries, skipped }
}

const ENDPOINT = '/api/dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'
const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers })

/** Fetch-style resource factory kept separate from HTTP so it can be tested directly. */
export function createResource(root = ROOT) {
  return async (request) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('只读', { status: 405, headers: { Allow: 'GET, HEAD', ...headers } })
    try {
      const url = new URL(request.url)
      if (url.pathname === ENDPOINT + '/index.json') {
        const { entries, skipped } = await snapshot(root)
        const response = reply(200, { version: 1, readAt: Date.now(), entries, skipped })
        if (request.method === 'HEAD') return new Response(null, { status: response.status, headers: response.headers })
        return response
      }
      if (url.pathname === ENDPOINT + '/image') {
        const path = url.searchParams.get('path')
        const { files } = await catalog(root)
        const image = await readImage(path, files, root)
        if (!image) return reply(404, { error: 'not-indexed' })
        return new Response(request.method === 'HEAD' ? null : image.bytes, {
          headers: {
            'Content-Type': image.mime, 'Content-Length': String(image.bytes.length),
            'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'",
          },
        })
      }
      return reply(404, { error: 'not-found' })
    } catch (error) {
      console.error('[seedbank-workbench]', error)
      return reply(503, { error: 'read-failed' })
    }
  }
}

export { ENDPOINT }
