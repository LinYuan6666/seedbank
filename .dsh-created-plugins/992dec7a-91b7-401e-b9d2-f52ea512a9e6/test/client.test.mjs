import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const here = dirname(dirname(fileURLToPath(import.meta.url)))
const pkg = JSON.parse(await readFile(join(here, 'package.json'), 'utf8'))
const NS = 'dsh-local-view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'
const ENDPOINT = '/api/dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'
const PANEL = 'seedbank-workbench'
const PACKAGE = '@dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'

test('manifest keeps the reserved identity, exports and patch', async () => {
  assert.equal(pkg.name, PACKAGE)
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  for (const target of ['./index.js', './client.js', './catalog.js']) {
    assert.ok((await readFile(join(here, target), 'utf8')).length > 0, target)
  }
  assert.equal(pkg.files.includes('probe.txt'), false)
})

test('built client is standalone, wrapped, and contains no build markers', async () => {
  const code = await readFile(join(here, 'client.js'), 'utf8')
  assert.doesNotMatch(code, /\b__(?:DICTS|PATHS)__\b/)
  assert.ok(code.includes("NS = '" + NS + "'"))
  assert.ok(code.includes("ENDPOINT = '" + ENDPOINT + "'"))
  assert.ok(code.includes("PANEL = '" + PANEL + "'"))
  assert.doesNotThrow(() => new Function(code), 'client.js must be valid JavaScript')
  assert.match(code, /window\.__ModuleLoader__\.load\(\{\s*id: '@dsh-local\/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6',\s*factory\(require\) \{/)
})

test('factory registers only its own slots and flat localized dictionaries, and releases them', async () => {
  const code = await readFile(join(here, 'client.js'), 'utf8')
  let mod
  vm.runInNewContext(code, { window: { __ModuleLoader__: { load(entry) { mod = entry } } } })
  assert.equal(mod.id, PACKAGE)
  assert.equal(typeof mod.factory, 'function')
  const react = {
    createElement: () => null, Fragment: 'fragment', useState: () => [], useEffect: () => {}, useMemo: () => null,
    useRef: () => ({}), useCallback: (fn) => fn, useId: () => 'id',
  }
  const plugin = mod.factory((name) => { assert.equal(name, 'react'); return react })
  assert.deepEqual([...plugin.inject].sort(), ['locale', 'slots'])

  const state = { active: 'zh' }
  const registered = []
  const slotInjections = []
  const registeredSlots = []
  const localeDisposed = []
  let effectCleanup
  const ctx = {
    effect(fn) { effectCleanup = fn(); return effectCleanup },
    locale: {
      getSnapshot: () => ({ active: state.active, locales: [], revision: 1 }),
      getLocale: () => ({ active: state.active, locales: [], revision: 1 }),
      register(ns, locale, dict) { registered.push({ ns, locale, dict }); return () => localeDisposed.push(locale) },
    },
    slots: {
      inject(name, callback) { slotInjections.push(name); return callback() },
      register(options, component) { registeredSlots.push({ options, component }); return () => { options.disposed = true } },
    },
  }
  plugin.apply(ctx)
  assert.deepEqual(slotInjections.sort(), ['main', 'sidebar.panellist'])
  assert.deepEqual(registered.map(r => r.locale).sort(), ['en', 'zh'])
  for (const entry of registered) {
    assert.equal(entry.ns, NS)
    for (const [key, value] of Object.entries(entry.dict)) assert.equal(typeof value, 'string', entry.locale + '.' + key)
    const expected = JSON.parse(await readFile(join(here, 'locale', entry.locale + '.json'), 'utf8'))
    delete expected.meta
    // Spread into this realm: the factory runs in a vm context, so its object prototypes differ.
    assert.deepEqual({ ...entry.dict }, expected)
    assert.ok(Object.keys(entry.dict).length > 60)
  }

  const sidebar = registeredSlots.find(s => s.options.name === 'sidebar.panellist')
  const main = registeredSlots.find(s => s.options.name === 'main')
  assert.ok(sidebar && main)
  // The same own id links the launcher to its main page and cannot collide with shipped entries.
  assert.equal(sidebar.options.id, PANEL)
  assert.equal(main.options.key, PANEL)
  assert.equal(sidebar.options.id, main.options.key)
  assert.equal(typeof sidebar.component, 'function')
  assert.equal(typeof main.component, 'function')
  assert.equal(sidebar.options.label(), 'Seedbank 工作台')
  state.active = 'en'
  assert.equal(sidebar.options.label(), 'Seedbank workbench')
  assert.equal(main.options.label(), 'Seedbank workbench')

  // Teardown through the Cordis effect releases both dictionary registrations exactly once.
  assert.equal(typeof effectCleanup, 'function')
  effectCleanup()
  effectCleanup()
  assert.deepEqual(localeDisposed.sort(), ['en', 'zh'])
})
