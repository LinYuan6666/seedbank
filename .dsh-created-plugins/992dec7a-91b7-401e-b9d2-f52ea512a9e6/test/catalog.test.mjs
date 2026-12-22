import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ENDPOINT, catalog, createResource, readImage, resolveLink, snapshot } from '../catalog.js'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02])

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'seedbank-workbench-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const put = async (name, body = '# x\n') => {
    const file = join(root, ...name.split('/'))
    await mkdir(join(file, '..'), { recursive: true })
    await writeFile(file, body)
  }
  await put('README.md', '# Root\n\n[work](me/creations/a.md)\n')
  await put('AGENTS.md', '# Agent guidance only\n')
  await put('me/README.md', '# Me\n')
  await put('me/creations/README.md', '# Creations\n')
  await put('me/creations/a.md', '# Work A\r\n\r\n![cover](a.png)\r\n')
  await put('me/creations/a.png', PNG)
  await put('me/creations/notes.txt', 'plain notes')
  await put('world/hotspots/h.md', '# Signal')
  await put('conversations/c.md', '# Review')
  await put('private/secret.md', 'never indexed')
  await put('me/draft.private.md', 'never indexed')
  await put('me/.hidden.md', 'never indexed')
  await put('me/creations/photo.private.png', PNG)
  await put('me/creations/.cache.png', PNG)
  await put('node_modules/pkg/README.md', 'never indexed')
  await put('other/unlisted.md', 'never indexed')
  await put('me/creations/archive.zip', 'not a displayable type')
  return root
}

test('resolveLink stays relative to the repository root', () => {
  assert.equal(resolveLink('me/creations/a.md', 'a.png'), 'me/creations/a.png')
  assert.equal(resolveLink('me/creations/a.md', '../assets/b.png#x'), 'me/assets/b.png')
  assert.equal(resolveLink('README.md', 'me/README.md'), 'me/README.md')
  assert.equal(resolveLink('README.md', 'me%20notes/a.md?q=1'), 'me notes/a.md')
  assert.equal(resolveLink('README.md', '../../outside.md'), undefined)
  assert.equal(resolveLink('README.md', 'https://example.com/x'), undefined)
  assert.equal(resolveLink('README.md', '#heading'), undefined)
  assert.equal(resolveLink('', 'a.md'), undefined)
})

test('catalog indexes only existing public Markdown, text and raster images', async (t) => {
  const root = await fixture(t)
  const { files, skipped } = await catalog(root)
  assert.deepEqual([...files.keys()].sort(), [
    'README.md', 'conversations/c.md', 'me/README.md', 'me/creations/README.md', 'me/creations/a.md',
    'me/creations/a.png', 'me/creations/notes.txt', 'world/hotspots/h.md',
  ])
  assert.equal(files.get('me/creations/a.png'), 'image/png')
  assert.equal(files.get('me/creations/a.md'), 'text')
  for (const key of ['AGENTS.md', 'private/secret.md', 'me/draft.private.md', 'me/.hidden.md', 'other/unlisted.md', 'node_modules/pkg/README.md']) assert.equal(files.has(key), false, key)
  // Unsupported and excluded entries inside an indexed folder are never included.
  for (const key of ['me/creations/archive.zip', 'me/creations/photo.private.png', 'me/creations/.cache.png']) assert.equal(files.has(key), false, key)
})

test('snapshot reads bytes read-only and normalizes line endings in memory', async (t) => {
  const root = await fixture(t)
  const before = await (await import('node:fs/promises')).readFile(join(root, 'me', 'creations', 'a.md'), 'utf8')
  const { entries } = await snapshot(root)
  const md = entries.find(e => e.path === 'me/creations/a.md')
  assert.equal(md.text, '# Work A\n\n![cover](a.png)\n')
  assert.equal(md.text.includes('\r'), false)
  assert.equal(typeof md.modified, 'number')
  const after = await (await import('node:fs/promises')).readFile(join(root, 'me', 'creations', 'a.md'), 'utf8')
  assert.equal(after, before, 'the original file must not be rewritten')
  assert.equal('text' in entries.find(e => e.path === 'me/creations/a.png'), false)
})

test('readImage accepts only indexed image paths', async (t) => {
  const root = await fixture(t)
  const { files } = await catalog(root)
  const image = await readImage('me/creations/a.png', files, root)
  assert.equal(image.mime, 'image/png')
  assert.deepEqual(image.bytes, PNG)
  assert.equal(await readImage('me/creations/a.md', files, root), undefined)
  assert.equal(await readImage('private/secret.md', files, root), undefined)
  assert.equal(await readImage('../outside.png', files, root), undefined)
  assert.equal(await readImage('../private/secret.png', files, root), undefined)
  assert.equal(await readImage('me/creations/../../private/x.png', files, root), undefined)
})

test('resource serves read-only index and images with safe headers', async (t) => {
  const root = await fixture(t)
  const resource = createResource(root)
  const index = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/index.json'))
  assert.equal(index.status, 200)
  assert.equal(index.headers.get('content-type'), 'application/json; charset=utf-8')
  assert.equal(index.headers.get('cache-control'), 'no-store')
  assert.equal(index.headers.get('x-content-type-options'), 'nosniff')
  const body = await index.json()
  assert.equal(body.version, 1)
  assert.ok(body.entries.some(e => e.path === 'me/creations/a.md' && e.text.includes('Work A')))
  assert.ok(!body.entries.some(e => e.path === 'AGENTS.md' || e.path.startsWith('private/')))

  const head = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/index.json', { method: 'HEAD' }))
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')

  const img = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/image?path=' + encodeURIComponent('me/creations/a.png')))
  assert.equal(img.status, 200)
  assert.equal(img.headers.get('content-type'), 'image/png')
  assert.equal(img.headers.get('content-security-policy'), "default-src 'none'")
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), PNG)

  for (const bad of ['private/secret.md', '../package.json', 'AGENTS.md', 'me/creations/not-there.png', '']) {
    const missing = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/image?path=' + encodeURIComponent(bad)))
    assert.equal(missing.status, 404, bad)
  }
  const write = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/index.json', { method: 'POST' }))
  assert.equal(write.status, 405)
  assert.equal(write.headers.get('allow'), 'GET, HEAD')
  const unknown = await resource(new Request('http://127.0.0.1' + ENDPOINT + '/other'))
  assert.equal(unknown.status, 404)
  const foreign = await resource(new Request('http://127.0.0.1/api/other/index.json'))
  assert.equal(foreign.status, 404)
})
