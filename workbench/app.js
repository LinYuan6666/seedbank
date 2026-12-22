const view = document.querySelector('#view')
const dialog = document.querySelector('dialog')
const input = dialog.querySelector('input')
const md = window.markdownit({ html: false })
const esc = md.utils.escapeHtml
const creations = 'me/creations/README.md'
const assets = 'me/assets/README.md'
const imageURL = path => '/image?path=' + encodeURIComponent(path)
const route = path => '#/' + path.split('/').map(encodeURIComponent).join('/')
const files = new Map()
let docs, projects, items
// Resolve images before the browser sees their src. No remote embeds or raw HTML.
md.renderer.rules.image = (tokens, index, options, env) => {
  const token = tokens[index]
  const path = localPath(env.path, token.attrGet('src'))
  const alt = esc(token.content)
  if (!path || !files.get(path).type.startsWith('image/')) return alt
  return '<img class="' + (path.includes('/avatar') ? 'portrait' : '') + '" src="' + imageURL(path) + '" alt="' + alt + '">'
}

const icons = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  next: 'm9 6 6 6-6 6',
  note: 'M14 3H5v18h14V8l-5-5v5h5M9 12h6m-6 4h5',
  idea: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
  chat: 'M6 4h12q3 0 3 3v8q0 3-3 3h-8l-6 3v-4q-1-1-1-3V7q0-3 3-3Zm2 5h8m-8 4h5',
  film: 'M3 5h18v15H3zM3 10h18M8 5l-3 5m10-5-3 5m8-5-2 5',
  book: 'M12 6C9 4 6 4 2 4v15q6 0 10 2 4-2 10-2V4q-6 0-10 2v15',
  cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  mark: 'M5 3h14v18l-7-4-7 4Z',
}
function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[name] + '"/></svg>'
}
function describe(path) {
  if (path.startsWith('me/creations/')) return ['创作', 'film', 'create']
  if (path.startsWith('me/ideas/') || path === 'me/inbox.md') return ['想法', 'idea', 'create']
  if (path.startsWith('me/results/')) return ['成果', 'mark', 'create']
  if (path.startsWith('me/assets/') || path.includes('/assets/')) return ['资产', 'cube', 'assets']
  if (path.startsWith('conversations/')) return ['复盘', 'chat', 'library']
  if (path.startsWith('world/hotspots/')) return ['热点', 'mark', 'library']
  if (path.startsWith('world/')) return ['研究', 'book', 'library']
  return ['手记', 'note', 'library']
}
function localPath(from, target) {
  try {
    const url = new URL(target, new URL('/' + from, location.origin))
    if (url.origin !== location.origin) return
    const path = decodeURIComponent(url.pathname.slice(1))
    return files.has(path) ? path : undefined
  } catch { return }
}

// Read the existing Markdown tables, including their order and relative file links.
function indexRows(path) {
  const tokens = md.parse(files.get(path)?.text || '', {})
  const rows = []
  let cells
  for (const token of tokens) {
    if (token.type === 'tr_open') cells = []
    if (cells && token.type === 'inline') {
      const link = token.children.find(t => t.type === 'link_open')
      const target = link && localPath(path, link.attrGet('href'))
      const text = token.children.filter(t => ['text','code_inline'].includes(t.type)).map(t => t.content).join('')
      cells.push({ text, target })
    }
    if (token.type === 'tr_close') {
      if (cells[1]?.target) rows.push({ path: cells[1].target, name: cells[0].text, title: cells[1].text, detail: cells[2]?.text || '' })
      cells = null
    }
  }
  return rows
}
function listRow(doc, subtitle = '', label = doc.title, indexedDate = '') {
  const date = /^20\d\d-\d\d-\d\d$/.test(indexedDate) ? indexedDate : new Date(doc.modified).toLocaleDateString('sv-SE')
  const [category, symbol] = describe(doc.path)
  return '<a class="item" href="' + route(doc.path) + '"><span class="glyph ' + symbol + '">' + icon(symbol) +
    '</span><span class="item-body"><strong>' + esc(label) + '</strong>' +
    (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') + '</span><span class="category">' + category +
    '</span><time datetime="' + date + '">' + date.slice(5).replace('-', '/') + '</time>' + icon('next') + '</a>'
}
function heading(title, url, action) {
  return '<div class="heading"><h2>' + title + '</h2><a href="' + url + '">' + action + icon('arrow') + '</a></div>'
}
function hero(project) {
  if (!project) return '<h1>工作台</h1><p>创作目录里还没有可打开的作品。</p>'
  const doc = files.get(project.path)
  const art = project.path.replace(/\.md$/, '.png')
  const cue = doc.text.match(/^\*\*(?:下次先讨论|下一步)\*\*\s*([^？。\n]+[？。]?)/m)?.[1]
  const anchor = doc.text.match(/^## (.*(?:留下|拟留|计划保留).*)$/m)?.[1]
  const link = route(project.path)
  const id = project.path.split('/').pop().replace(/\.md$/, '').replaceAll('-', ' ').toUpperCase()
  return '<section class="hero">' + (files.has(art) ? '<img class="hero-art" src="' + imageURL(art) + '" alt="项目概念题图">' : '') +
    '<div class="hero-body"><div class="eyebrow"><i></i>当前创作 <b></b> <span>' + esc(id) +
    '</span></div><h1>' + esc(project.title) + '</h1><p>' + esc(cue || project.detail) +
    '</p><div class="actions"><a class="primary" href="' + link + '">查看方案' + icon('arrow') + '</a>' +
    (anchor ? '<a class="secondary" href="' + link + '#' + encodeURIComponent(anchor) + '">' + icon('cube') + '拟留资产</a>' : '') +
    '</div></div></section>'
}
function tile(item, compact = false) {
  const file = files.get(item.path)
  const img = file.type.startsWith('image/')
  const thumb = img ? '<img src="' + imageURL(file.path) + '" alt="">' : icon('note')
  return '<a href="' + route(file.path) + '" class="tile"><div class="thumb">' + thumb + '</div><strong>' +
    esc(item.name) + '</strong>' + (compact ? '' : '<small>' + esc(item.title) + '</small>') + '</a>'
}
function home() {
  const recent = docs.filter(d => !d.path.endsWith('README.md') && !d.path.includes('/assets/') &&
    d.path !== projects[0]?.path && !d.path.endsWith('.txt')).slice(0, 4)
  const images = items.filter(i => files.get(i.path).type.startsWith('image/') && !/^旧版/.test(i.name)).slice(0, 3)
  return hero(projects[0]) + '<div class="columns"><section>' + heading('最近记录', '#library', '全部资料') +
    recent.map(d => listRow(d)).join('') + '</section><section>' + heading('我的资产', '#assets', '全部资产') +
    '<div class="tiles">' + images.map(i => tile(i,true)).join('') + '</div></section></div>'
}
function group(title, rows) {
  return rows.length ? '<section class="group"><h2>' + title + '</h2>' + rows.join('') + '</section>' : ''
}
function createPage() {
  const more = docs.filter(d => d.path.startsWith('me/creations/') && d.path !== creations && !projects.some(p => p.path === d.path))
  return '<h1>创作</h1>' + group('作品方案', projects.map(p => listRow(files.get(p.path),p.detail,p.title,p.name)).concat(more.map(d => listRow(d)))) +
    group('想法与随手记', docs.filter(d => describe(d.path)[0] === '想法' && !d.path.endsWith('/README.md')).map(d => listRow(d))) +
    group('成果', docs.filter(d => d.path.startsWith('me/results/')).map(d => listRow(d)))
}
function library() {
  const groups = [
    ['创作与想法', 'me/creations/', 'me/ideas/', 'me/results/', 'me/inbox.md'],
    ['热点与研究', 'world/'], ['对话与复盘', 'conversations/'],
    ['个人资料与资产', 'me/linyuan/', 'me/README.md', 'me/assets/', 'README.md'],
  ]
  const rest = new Set(docs)
  let output = '<h1>资料库</h1>'
  for (const [title,...prefixes] of groups) {
    const matching = docs.filter(d => prefixes.some(p => d.path.startsWith(p)))
    matching.forEach(d => rest.delete(d))
    output += group(title, matching.map(d => listRow(d)))
  }
  return output + group('其他资料', [...rest].map(d => listRow(d)))
}
function assetPage() {
  return '<div class="heading"><h1>资产</h1><a href="' + route(assets) + '">资产目录与存放位置' + icon('arrow') +
    '</a></div><div class="tiles gallery">' + items.map(i => tile(i)).join('') + '</div>'
}

function article(doc, parent) {
  const node = document.createElement('article')
  if (doc.type.startsWith('image/')) {
    const item = items.find(i => i.path === doc.path)
    node.innerHTML = '<h1>' + esc(item?.name || doc.path) + '</h1><p>' + esc(item?.detail || '') +
      '</p><a href="' + imageURL(doc.path) + '" target="_blank" rel="noopener"><img class="full" alt="查看原图" src="' + imageURL(doc.path) + '"></a>'
  } else if (doc.path.endsWith('.txt')) {
    node.innerHTML = '<pre>' + esc(doc.text) + '</pre>'
  } else {
    // Only translate the repository's simple inline image form. Raw HTML stays disabled.
    const text = doc.text.replace(/^<img src="([^"]+)" alt="([^"]*)" width="[\d%]+">$/gm, '![$2]($1)')
    node.innerHTML = md.render(text, { path: doc.path })
    node.querySelectorAll('h1,h2,h3,h4').forEach(h => h.id = h.textContent.trim())
    node.querySelectorAll('table').forEach(table => {
      const scroller = document.createElement('div')
      scroller.className = 'scroll'
      table.replaceWith(scroller)
      scroller.append(table)
    })
    node.querySelectorAll('a').forEach(a => {
      const href = a.getAttribute('href')
      if (/^https?:\/\//i.test(href)) {
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
      } else {
        const target = localPath(doc.path, href)
        if (target) a.href = route(target) + (href.includes('#') ? '#' + href.split('#')[1] : '')
        else a.replaceWith(a.textContent)
      }
    })
  }
  const crumb = document.createElement('div')
  crumb.className = 'crumb'
  crumb.innerHTML = '<a href="#' + parent + '">← ' + pages[parent].label + '</a><span>' + esc(doc.path) + '</span>'
  node.prepend(crumb)
  return node
}

const pages = {
  home: {label:'工作台', render:home}, create: {label:'创作', render:createPage},
  assets: {label:'资产', render:assetPage}, library: {label:'资料库', render:library},
}
function decode(value) {
  try { return decodeURIComponent(value) } catch { return value }
}
function render() {
  dialog.close()
  const [page, anchor] = location.hash.slice(1).split('#')
  const doc = page.startsWith('/') && files.get(decode(page.slice(1)))
  const parent = doc ? (items.some(i => i.path === doc.path) ? 'assets' : describe(doc.path)[2]) : (Object.hasOwn(pages,page) ? page : 'home')
  document.title = (doc?.title || pages[parent].label) + ' · Seedbank'
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + parent) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  })
  if (doc) view.replaceChildren(article(doc, parent))
  else if (page.startsWith('/')) view.innerHTML = '<h1>没有找到这份资料</h1><a href="#library">返回资料库</a>'
  else view.innerHTML = pages[parent].render()
  window.scrollTo(0,0)
  if (anchor) document.getElementById(decode(anchor))?.scrollIntoView()
}

function search() {
  const q = input.value.trim().toLowerCase()
  const matches = docs.filter(d => !q || (d.title + ' ' + d.path + ' ' + d.text).toLowerCase().includes(q))
    .sort((a,b) => Number(b.title.toLowerCase().includes(q)) - Number(a.title.toLowerCase().includes(q)))
  const images = q ? items.filter(i => files.get(i.path).type !== 'text' && (i.name+i.path).toLowerCase().includes(q)) : []
  const links = images.map(i => '<a class="item" href="' + route(i.path) + '">' + icon('cube') + esc(i.name) + '</a>')
  for (const d of q ? matches : matches.slice(0,5)) {
    const pos = d.text.toLowerCase().indexOf(q)
    const excerpt = !q || pos < 0 ? '' : d.text.slice(Math.max(0,pos-18),pos+48).replace(/[#*|]/g,'')
    links.push(listRow(d,excerpt))
  }
  document.querySelector('#matches').innerHTML = links.join('') || '<p>没有匹配的记录</p>'
}
function openSearch() {
  input.value = ''
  search()
  dialog.showModal()
  input.focus()
}
async function start() {
  const response = await fetch('/index.json')
  if (!response.ok) throw new Error('读取失败')
  for (const file of await response.json()) {
    file.title = file.text?.match(/^# (.+)$/m)?.[1] || file.path.split('/').pop()
    files.set(file.path, file)
  }
  docs = [...files.values()].filter(d => d.type === 'text' && d.path !== 'AGENTS.md').sort((a,b) => b.modified - a.modified)
  projects = indexRows(creations).filter(p => files.get(p.path).type === 'text')
  items = indexRows(assets)
  render()
  window.addEventListener('hashchange', render)
  document.querySelector('#open-search').onclick = openSearch
  document.querySelector('#close-search').onclick = () => dialog.close()
  input.oninput = search
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) dialog.querySelector('a')?.click() }
  dialog.onclick = e => { if (e.target.closest('a') || e.target === dialog) dialog.close() }
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault()
      if (!dialog.open) openSearch()
    }
  })
}
start().catch(err => {
  console.error(err)
  view.textContent = '无法读取 Seedbank，请检查本地服务后刷新页面。'
})
