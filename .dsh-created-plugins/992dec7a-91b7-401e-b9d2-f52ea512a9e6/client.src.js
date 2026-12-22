/**
 * Seedbank 工作台 · client source.
 * build.mjs embeds the locale dictionaries and writes the installable client.js.
 */
window.__ModuleLoader__.load({
  id: '@dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useRef, useCallback, Fragment } = React
    const NS = 'dsh-local-view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'
    const ENDPOINT = '/api/dsh-local/view-992dec7a-91b7-401e-b9d2-f52ea512a9e6'
    const PANEL = 'seedbank-workbench'
    const DICTS = __DICTS__

    // A small, host-independent Markdown reader: no raw HTML or remote embeds.
    function renderInline(text, ctx, key = 'i') {
      const nodes = []
      const re = /(`[^`]+`|!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*[^*]+\*\*|__[^_]+__)/g
      let last = 0, m, n = 0
      while ((m = re.exec(text))) {
        if (m.index > last) nodes.push(text.slice(last, m.index))
        const tok = m[0]
        if (tok[0] === '`') nodes.push(h('code', { key: key + n++ }, tok.slice(1, -1)))
        else if (tok.startsWith('!') || m[3]) {
          if (tok.startsWith('!')) {
            const img = renderImage(m[2], m[3], ctx)
            if (img) nodes.push(img)
            else nodes.push(h(Fragment, { key: key + n++ }, m[2]))
          } else {
            nodes.push(renderLink(m[4], m[5], ctx, key + n++))
          }
        } else if (tok.startsWith('**') || tok.startsWith('__')) nodes.push(h('strong', { key: key + n++ }, renderInline(tok.slice(2, -2), ctx, key + n)))
        last = re.lastIndex
      }
      if (last < text.length) nodes.push(text.slice(last))
      return nodes
    }

    function plain(text) {
      return String(text || '')
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`~]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    }

    function relative(from, target) {
      if (!from || typeof target !== 'string' || !target) return undefined
      let href = target.trim()
      if (href.startsWith('<') && href.endsWith('>')) href = href.slice(1, -1)
      if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('#') || href.startsWith('/')) return undefined
      const q = href.search(/[?#]/)
      let part = q < 0 ? href : href.slice(0, q)
      if (!part) return undefined
      try { part = decodeURIComponent(part) } catch (e) { /* literal */ }
      const parts = from.split('/').slice(0, -1)
      for (const seg of part.replace(/\\/g, '/').split('/')) {
        if (seg === '' || seg === '.') continue
        if (seg === '..') { if (!parts.length) return undefined; parts.pop() } else parts.push(seg)
      }
      return parts.join('/')
    }

    function slug(text) {
      return plain(text).trim().replace(/\s+/g, '-')
    }

    function renderImage(alt, src, ctx) {
      const path = relative(ctx.path, src)
      if (!path || !ctx.files.get(path)?.type?.startsWith('image/')) return null
      return h('img', {
        key: 'img-' + path + alt, src: ctx.imageURL(path), alt: alt || ctx.t('imageTitleFallback'),
        className: /\/avatar/.test(path) ? 'sb-md-portrait' : 'sb-md-image', loading: 'lazy', decoding: 'async',
      })
    }

    function renderLink(text, href, ctx, key) {
      if (/^https?:\/\//i.test(href)) {
        return h('a', { key, href, target: '_blank', rel: 'noopener noreferrer', title: ctx.t('openExternal') }, renderInline(text, ctx, key + 't'))
      }
      if (/^mailto:/i.test(href)) return h(Fragment, { key }, text)
      const path = relative(ctx.path, href)
      const hash = href.includes('#') ? '#' + href.split('#').slice(1).join('#') : ''
      if (path && ctx.files.has(path)) {
        return h('a', {
          key, href: '#doc', className: 'sb-link', onClick: (e) => { e.preventDefault(); ctx.openDoc(path, hash ? decodeSafe(hash.slice(1)) : '') },
        }, renderInline(text, ctx, key + 't'))
      }
      return h(Fragment, { key }, renderInline(text, ctx, key + 't'))
    }

    function decodeSafe(v) { try { return decodeURIComponent(v) } catch { return v } }

    function splitRow(line) {
      let s = line.trim()
      if (s.startsWith('|')) s = s.slice(1)
      if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
      const cells = []
      let cur = '', inCode = false
      for (let i = 0; i < s.length; i++) {
        const ch = s[i]
        if (ch === '`') inCode = !inCode
        if (ch === '\\' && s[i + 1] === '|') { cur += '|'; i++; continue }
        if (ch === '|' && !inCode) { cells.push(cur.trim()); cur = '' } else cur += ch
      }
      cells.push(cur.trim())
      return cells
    }
    const isDelimiter = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line || '')

    /** Read the existing README tables as projections without rewriting them. */
    function tableRows(text, path, files) {
      const lines = String(text || '').split('\n')
      const rows = []
      for (let i = 0; i + 1 < lines.length; i++) {
        if (!lines[i].includes('|') || !isDelimiter(lines[i + 1])) continue
        const header = splitRow(lines[i])
        i += 2
        for (; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) {
          const cells = splitRow(lines[i])
          const parsed = header.map((_, k) => ({ text: plain(cells[k] || ''), raw: cells[k] || '' }))
          let link
          for (const cell of parsed) {
            const m = /\[([^\]]+)\]\(([^)]+)\)/.exec(cell.raw)
            if (!m) continue
            const target = relative(path, m[2].replace(/^<|>$/g, ''))
            if (target) { link = { name: m[1], target, href: m[2] }; break }
          }
          if (link) rows.push({ cells: parsed, link })
        }
        i--
      }
      return rows
    }

    function mdTokens(text) {
      const blocks = []
      const src = text.replace(/^<img\s+src="([^"]+)"\s+alt="([^"]*)"(?:\s+width="[^"]*")?\s*\/?>\s*$/gm, '![$2]($1)').split('\n')
      let i = 0
      while (i < src.length) {
        const line = src[i]
        if (!line.trim()) { i++; continue }
        let m
        if ((m = /^(#{1,6})\s+(.*)$/.exec(line))) { blocks.push({ type: 'h', level: m[1].length, text: m[2].trim() }); i++; continue }
        if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { blocks.push({ type: 'hr' }); i++; continue }
        if (/^\s*```/.test(line)) {
          const lang = line.trim().slice(3).trim(), code = []; i++
          while (i < src.length && !/^\s*```/.test(src[i])) code.push(src[i++])
          i++; blocks.push({ type: 'pre', lang, text: code.join('\n') }); continue
        }
        if (line.includes('|') && isDelimiter(src[i + 1])) {
          const head = splitRow(line); i += 2; const rows = []
          while (i < src.length && src[i].includes('|') && src[i].trim()) rows.push(splitRow(src[i++]))
          blocks.push({ type: 'table', head, rows }); continue
        }
        if (/^\s*>\s?/.test(line)) {
          const quote = []
          while (i < src.length && /^\s*>\s?/.test(src[i])) quote.push(src[i++].replace(/^\s*>\s?/, ''))
          blocks.push({ type: 'quote', lines: quote }); continue
        }
        if (/^\s*(?:[-*+]|\d+[.)])\s+/.test(line)) {
          const ordered = /^\s*\d+[.)]\s+/.test(line); const items = []
          while (i < src.length && /^\s*(?:[-*+]|\d+[.)])\s+/.test(src[i])) {
            const before = src[i]
            items.push({ text: before.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''), depth: (/^(\s*)/.exec(before) || ['', ''])[1].replace(/\t/g, '  ').length })
            i++
          }
          blocks.push({ type: ordered ? 'ol' : 'ul', items }); continue
        }
        const para = []
        while (i < src.length && src[i].trim() && !/^(#{1,6})\s/.test(src[i]) && !/^\s*```/.test(src[i]) && !/^\s*>\s?/.test(src[i]) && !/^\s*(?:[-*+]|\d+[.)])\s+/.test(src[i]) && !/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(src[i])) {
          if (src[i].includes('|') && isDelimiter(src[i + 1])) break
          para.push(src[i++].trim())
        }
        if (para.length) {
          const text = para.join('\n')
          const imageOnly = /^!\[[^\]]*\]\([^)]+\)$/.test(text.trim())
          blocks.push({ type: imageOnly ? 'image' : 'p', text })
        } else i++
      }
      return blocks
    }

    function Markdown({ text, ctx }) {
      const blocks = useMemo(() => mdTokens(String(text || '').replace(/^\uFEFF/, '')), [text])
      return h('div', { className: 'sb-md' }, blocks.map((b, i) => {
        const key = 'b' + i
        if (b.type === 'h') {
          const level = Math.min(6, Math.max(1, b.level))
          return h('h' + level, { key, id: slug(b.text) }, renderInline(b.text, ctx, key))
        }
        if (b.type === 'hr') return h('hr', { key })
        if (b.type === 'pre') return h('pre', { key, 'data-lang': b.lang || undefined }, h('code', null, b.text))
        if (b.type === 'image') {
          const m = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(b.text.trim())
          return m ? h('figure', { key, className: 'sb-figure' }, renderImage(m[1], m[2], ctx)) : null
        }
        if (b.type === 'table') {
          const head = h('thead', null, h('tr', null, b.head.map((c, j) => h('th', { key: j }, renderInline(c, ctx, key + 'h' + j)))))
          const rows = h('tbody', null, b.rows.map((r, k) => h('tr', { key: k }, r.map((c, j) => h('td', { key: j, 'data-label': plain(b.head[j] || '') }, renderInline(c, ctx, key + 'c' + k + '-' + j))))))
          return h('div', { key, className: 'sb-table-scroll', tabIndex: 0, role: 'region', 'aria-label': ctx.t('tableLabel') }, h('table', null, head, rows))
        }
        if (b.type === 'quote') return h('blockquote', { key }, b.lines.map((l, j) => h('p', { key: j }, renderInline(l, ctx, key + 'q' + j))))
        if (b.type === 'ul') return h('ul', { key }, b.items.map((it, j) => h('li', { key: j }, renderInline(it.text, ctx, key + 'l' + j))))
        if (b.type === 'ol') return h('ol', { key }, b.items.map((it, j) => h('li', { key: j }, renderInline(it.text, ctx, key + 'l' + j))))
        return h('p', { key }, renderInline(b.text, ctx, key).flatMap((n, j) => typeof n === 'string' ? n.split('\n').flatMap((s, k) => k ? [h('br', { key: j + 'br' + k }), s] : [s]) : [n]))
      }))
    }

    function describe(path) {
      if (path.startsWith('me/creations/')) return ['categoryCreate', 'film']
      if (path.startsWith('me/ideas/') || path === 'me/inbox.md') return ['categoryIdea', 'idea']
      if (path.startsWith('me/results/')) return ['categoryResult', 'mark']
      if (path.startsWith('me/assets/') || path.includes('/assets/')) return ['categoryAsset', 'cube']
      if (path.startsWith('conversations/')) return ['categoryTalk', 'chat']
      if (path.startsWith('world/hotspots/')) return ['categoryHotspot', 'mark']
      if (path.startsWith('world/')) return ['categoryResearch', 'book']
      return ['categoryNote', 'note']
    }
    function parentOf(path, items) {
      if (items.some(it => it.path === path)) return 'assets'
      return path.startsWith('me/creations/') || path.startsWith('me/ideas/') || path.startsWith('me/results/') || path === 'me/inbox.md' ? 'create' : 'library'
    }

    const ICONS = {
      logo: 'M2 11 19 18 36 11 28 25H10ZM10 14l9-11 9 11m-18 11 9-7',
      arrow: 'M4 12h16m-6-6 6 6-6 6',
      next: 'm9 6 6 6-6 6',
      search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 6 6',
      refresh: 'M20 11a8 8 0 1 0-2 6m2-6V5m0 6h-6',
      note: 'M14 3H5v18h14V8l-5-5v5h5M9 12h6m-6 4h5',
      idea: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
      chat: 'M6 4h12q3 0 3 3v8q0 3-3 3h-8l-6 3v-4q-1-1-1-3V7q0-3 3-3Zm2 5h8m-8 4h5',
      film: 'M3 5h18v15H3zM3 10h18M8 5l-3 5m10-5-3 5m8-5-2 5',
      book: 'M12 6C9 4 6 4 2 4v15q6 0 10 2 4-2 10-2V4q-6 0-10 2v15',
      cube: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
      mark: 'M5 3h14v18l-7-4-7 4Z',
      copy: 'M9 9h11v11H9zM5 15V4h11',
      close: 'm6 6 12 12M18 6 6 18',
      back: 'M19 12H5m6-6-6 6 6 6',
      image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M8 9h.01',
    }
    function Icon({ name, size = 18, className = '' }) {
      return h('svg', { className: 'sb-icon ' + className, width: size, height: size, viewBox: name === 'logo' ? '0 0 38 32' : '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
        h('path', { d: ICONS[name] }))
    }

    const CSS = `
.sb-root{container-type:inline-size;height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:14px/1.6 'Segoe UI',system-ui,'PingFang SC','Microsoft YaHei',sans-serif;overflow:hidden}
.sb-root *{box-sizing:border-box}
.sb-root button,.sb-root input{font:inherit;color:inherit}
.sb-root a{color:inherit;text-decoration:none}
.sb-root :focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:4px}
.sb-header{display:flex;align-items:center;gap:18px;min-height:58px;padding:0 28px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);flex:none;flex-wrap:wrap}
.sb-brand{display:flex;align-items:baseline;gap:4px;margin-right:auto;min-width:0;padding:10px 0}
.sb-brand strong{font:600 22px/1.2 Georgia,'Songti SC','SimSun',serif;letter-spacing:-.4px;color:var(--dsw-alias-label-primary)}
.sb-brand span{font-size:12px;letter-spacing:.05em;color:var(--dsw-alias-label-secondary);padding-left:10px;margin-left:8px;border-left:1px solid var(--dsw-alias-border-l2)}
.sb-nav{display:flex;align-items:stretch;gap:2px;align-self:stretch}
.sb-nav button{position:relative;border:0;background:transparent;padding:0 14px;cursor:pointer;color:var(--dsw-alias-label-secondary);font-size:14px;white-space:nowrap}
.sb-nav button:hover{color:var(--dsw-alias-label-primary)}
.sb-nav button[aria-current="page"]{color:var(--dsw-alias-label-primary);font-weight:600}
.sb-nav button[aria-current="page"]::after{content:'';position:absolute;left:12px;right:12px;bottom:-1px;height:2px;background:var(--dsw-alias-brand-primary);border-radius:2px 2px 0 0}
.sb-tools{display:flex;align-items:center;gap:8px}
.sb-searchbtn,.sb-refresh{display:inline-flex;align-items:center;gap:7px;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:6px 10px;font-size:13px!important;color:var(--dsw-alias-label-secondary)!important;cursor:pointer;white-space:nowrap}
.sb-searchbtn{min-width:150px}
.sb-searchbtn:hover,.sb-refresh:hover{color:var(--dsw-alias-label-primary)!important;border-color:var(--dsw-alias-border-l2)}
.sb-refresh:disabled{opacity:.55;cursor:default}
.sb-main{flex:1;overflow:auto;min-height:0;scrollbar-gutter:stable}
.sb-wrap{width:min(1120px,calc(100% - 56px));margin:0 auto;padding:28px 0 56px}
.sb-intro{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap}
.sb-intro h1{font-size:24px;line-height:1.3;font-weight:600;margin:0;letter-spacing:-.2px}
.sb-meta{font-size:12px;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:8px}
.sb-meta i{width:4px;height:4px;border-radius:50%;background:var(--dsw-alias-state-success-primary);display:inline-block}
.sb-hero{position:relative;overflow:hidden;border-radius:16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);isolation:isolate}
.sb-hero-art{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;object-position:75% center}
.sb-hero::after{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,var(--dsw-alias-bg-base) 0%,var(--dsw-alias-bg-base) 30%,transparent 85%)}
.sb-hero-body{padding:44px 40px;max-width:62%;min-width:0}
.sb-eyebrow{display:flex;align-items:center;gap:9px;color:var(--dsw-alias-brand-primary);font-size:12px;font-weight:600;letter-spacing:.06em}
.sb-eyebrow i{width:6px;height:6px;border-radius:50%;background:currentColor}
.sb-eyebrow b{height:11px;width:1px;background:var(--dsw-alias-border-l2)}
.sb-eyebrow span{font:11px Consolas,monospace;letter-spacing:.12em;color:var(--dsw-alias-label-secondary)}
.sb-hero h1{font-size:clamp(25px,3cqw,36px);line-height:1.35;margin:16px 0 14px;font-weight:600;letter-spacing:-.5px;text-wrap:balance}
.sb-hero p{margin:0 0 20px;color:var(--dsw-alias-label-secondary);font-size:14px;line-height:1.85;max-width:34em}
.sb-cue-label{display:inline-block;margin-right:10px;padding:1px 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:5px;font-size:12px;line-height:1.7;font-weight:600;color:var(--dsw-alias-label-primary);vertical-align:1px;white-space:nowrap}
.sb-actions{display:flex;gap:10px;flex-wrap:wrap}
.sb-btn{display:inline-flex;align-items:center;gap:8px;border-radius:8px;padding:8px 15px;font-size:13px;font-weight:550;cursor:pointer;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);line-height:1.5}
.sb-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.sb-btn.primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base)}
.sb-btn.primary:hover{filter:brightness(1.08)}
.sb-btn.ghost{border-color:transparent;background:transparent;color:var(--dsw-alias-label-secondary);padding:7px 9px}
.sb-btn.ghost:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.sb-columns{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:clamp(24px,5cqw,64px);margin-top:32px}
.sb-section{min-width:0}
.sb-section-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
.sb-section-head h2{font-size:16px;font-weight:600;margin:0;letter-spacing:.1px;line-height:1.4}
.sb-link{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--dsw-alias-label-secondary)!important;cursor:pointer;white-space:nowrap}
.sb-link:hover{color:var(--dsw-alias-brand-primary)!important}
.sb-link .sb-icon{width:14px;height:14px}
.sb-list{list-style:none;margin:0;padding:0}
.sb-row{display:flex;align-items:center;gap:12px;min-height:58px;padding:10px 4px;cursor:pointer;width:100%;border:0;background:none;text-align:left}
.sb-row + .sb-row{border-top:1px solid var(--dsw-alias-border-l1)}
.sb-row:hover .sb-row-title{color:var(--dsw-alias-brand-primary)}
.sb-glyph{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary)}
.sb-glyph-create{color:var(--dsw-alias-brand-primary)}
.sb-row-body{flex:1;min-width:0;display:grid;gap:2px}
.sb-row-title{font-size:14px;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);line-height:1.5}
.sb-row-sub{font-size:12px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.5}
.sb-row-sub mark,.sb-hit mark{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);border-radius:2px;padding:0 1px}
.sb-row-cat{font-size:12px;color:var(--dsw-alias-label-secondary);white-space:nowrap;flex:none}
.sb-row-time{font-size:12px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;flex:none;white-space:nowrap}
.sb-row > .sb-icon{color:var(--dsw-alias-label-secondary);flex:none;width:15px;height:15px}
.sb-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding-top:7px}
.sb-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(190px,100%),1fr));gap:22px 18px}
.sb-tile{display:flex;flex-direction:column;min-width:0;cursor:pointer;background:none;border:0;padding:0;text-align:left}
.sb-thumb{position:relative;overflow:hidden;aspect-ratio:1/1;display:grid;place-items:center;background:var(--dsw-alias-bg-layer-2);border-radius:11px;border:1px solid var(--dsw-alias-border-l1);margin-bottom:8px;width:100%}
.sb-thumb img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s ease}
.sb-tile:hover img{transform:scale(1.04)}
.sb-tile strong{font-size:13px;font-weight:550;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);width:100%}
.sb-tile small{font-size:12px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;line-height:1.6}
.sb-tile:hover strong{color:var(--dsw-alias-brand-primary)}
.sb-cover{border-radius:14px;overflow:hidden;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);margin-bottom:22px}
.sb-cover img{display:block;width:100%;max-height:380px;object-fit:cover}
.sb-cover figcaption{padding:9px 14px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.sb-group{margin-top:26px}
.sb-group > h2{font-size:13px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.05em;margin:0 0 4px;padding-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sb-group > h3{font-size:12px;padding:16px 0 4px;margin:0;color:var(--dsw-alias-label-secondary);font-weight:600}
.sb-empty{padding:36px 0;color:var(--dsw-alias-label-secondary);font-size:14px;margin:0}
.sb-state{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:70px 20px;gap:10px;min-height:300px}
.sb-state .sb-glyph{width:46px;height:46px;border-radius:12px}
.sb-state h2{font-size:18px;margin:6px 0 0;font-weight:600}
.sb-state p{max-width:420px;margin:0 0 8px;color:var(--dsw-alias-label-secondary);line-height:1.8}
.sb-spinner{width:22px;height:22px;border-radius:50%;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);animation:sb-spin .8s linear infinite}
@keyframes sb-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.sb-root *{transition:none!important;animation:none!important}}
.sb-search-head{display:flex;align-items:center;gap:8px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:11px;padding:10px 14px;margin-bottom:14px}
.sb-search-head > .sb-icon{color:var(--dsw-alias-label-secondary);flex:none}
.sb-search-head input{flex:1;border:0;outline:0;background:transparent;font-size:16px;min-width:0;padding:5px 2px}
.sb-search-head input:focus-visible{outline:none}
.sb-search-head:focus-within{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-2)}
.sb-search-results{display:flex;flex-direction:column}
.sb-search-results .sb-row{padding-left:8px;padding-right:8px;border-radius:8px}
.sb-search-results .sb-row:hover{background:var(--dsw-alias-bg-layer-1)}
.sb-search-results .sb-row + .sb-row{border-top-color:var(--dsw-alias-border-l1)}
.sb-hint{color:var(--dsw-alias-label-secondary);font-size:13px;padding:16px 0 10px;margin:0}
.sb-count{font-size:12px;color:var(--dsw-alias-label-secondary);margin:0 0 8px;padding-left:8px}
.sb-article{max-width:820px;margin:0 auto;min-width:0}
.sb-crumb{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:22px;padding-bottom:14px;border-bottom:1px solid var(--dsw-alias-border-l1)}
.sb-crumb .sb-meta{overflow-wrap:anywhere}
.sb-md{color:var(--dsw-alias-label-primary);font-size:15px;line-height:1.9;overflow-wrap:anywhere}
.sb-md h1{font-size:27px;line-height:1.35;font-weight:600;margin:0 0 18px;letter-spacing:-.3px;scroll-margin-top:16px}
.sb-md h2{font-size:19px;line-height:1.45;font-weight:600;margin:30px 0 10px;scroll-margin-top:16px}
.sb-md h3{font-size:16px;line-height:1.5;font-weight:600;margin:24px 0 8px;scroll-margin-top:16px}
.sb-md h4,.sb-md h5,.sb-md h6{font-size:14px;margin:18px 0 8px}
.sb-md p{margin:12px 0}
.sb-md .sb-md-image{display:block;max-width:100%;height:auto;max-height:520px;object-fit:contain;border-radius:12px;margin:16px 0 18px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.sb-md .sb-md-portrait{display:block;max-width:148px;height:auto;border-radius:10px;margin:12px 0 16px;border:1px solid var(--dsw-alias-border-l1)}
.sb-md a{color:var(--dsw-alias-brand-primary)!important;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px;cursor:pointer}
.sb-md a:hover{text-decoration-thickness:2px}
.sb-md strong{font-weight:600;color:var(--dsw-alias-label-primary)}
.sb-md code{font:13px/1.6 Consolas,'SFMono-Regular',monospace;padding:2px 5px;border-radius:4px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.sb-md pre{margin:14px 0;padding:15px 17px;border-radius:10px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);overflow-x:auto;font:13px/1.7 Consolas,'SFMono-Regular',monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.sb-md pre code{padding:0;background:transparent;font-size:inherit}
.sb-md blockquote{margin:16px 0;padding:8px 18px;border-left:3px solid var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-1);border-radius:0 8px 8px 0}
.sb-md blockquote p{margin:6px 0}
.sb-md ul,.sb-md ol{margin:12px 0;padding-left:1.5em}
.sb-md li{margin:5px 0;padding-left:2px}
.sb-md li::marker{color:var(--dsw-alias-label-secondary)}
.sb-md hr{border:0;border-top:1px solid var(--dsw-alias-border-l1);margin:26px 0}
.sb-table-scroll{overflow-x:auto;margin:16px 0;border:1px solid var(--dsw-alias-border-l1);border-radius:9px}
.sb-md table{width:100%;border-collapse:collapse;font-size:13px;line-height:1.75}
.sb-md th,.sb-md td{padding:9px 12px;text-align:left;vertical-align:top;border-bottom:1px solid var(--dsw-alias-border-l1);min-width:90px}
.sb-md tr:last-child td{border-bottom:0}
.sb-md th{font-weight:600;background:var(--dsw-alias-bg-layer-1);white-space:nowrap}
.sb-md th:first-child,.sb-md td:first-child{padding-left:14px}
.sb-md th:last-child,.sb-md td:last-child{padding-right:14px}
.sb-md figure{margin:18px 0}
.sb-md figure img{margin:0}
.sb-imagearticle{display:flex;flex-direction:column;gap:16px}
.sb-imageframe{display:grid;place-items:center;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:14px;padding:16px;min-height:180px}
.sb-imageframe img{display:block;max-width:100%;max-height:65vh;object-fit:contain;border-radius:6px}
.sb-imageinfo{display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:space-between}
.sb-imageinfo p{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;flex:1;min-width:200px}
.sb-imageactions{display:flex;gap:8px;flex-wrap:wrap}
.sb-preplain{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.8 Consolas,'SFMono-Regular',monospace;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:16px;margin:0}
.sb-navicon{display:grid;place-items:center}
.sb-navicon-svg{display:block}
.sb-brandline{display:flex;align-items:center;gap:8px}
@container (max-width:780px){
  .sb-header{padding:0 16px;gap:6px 12px;min-height:50px}
  .sb-brand{margin-right:auto}
  .sb-brand span{display:none}
  .sb-brandline strong{font-size:20px}
  .sb-tools{order:3}
  .sb-refresh span{display:none}
  .sb-searchbtn{min-width:0}
  .sb-searchbtn kbd,.sb-tools kbd{display:none}
  .sb-nav{order:4;width:100%;height:40px;margin:0 -8px;overflow-x:auto}
  .sb-nav button{padding:0 12px;flex:1}
  .sb-wrap{width:calc(100% - 32px);padding:20px 0 40px}
  .sb-hero-body{padding:30px 24px;max-width:80%}
  .sb-columns{grid-template-columns:minmax(0,1fr);gap:24px;margin-top:24px}
  .sb-row-cat{display:none}
  .sb-md h1{font-size:23px}
  .sb-md h2{font-size:18px}
}
@container (max-width:520px){
  .sb-header{min-height:48px}
  .sb-hero{border-radius:12px}
  .sb-hero-art{height:190px;object-position:82% 40%}
  .sb-hero::after{background:linear-gradient(0deg,var(--dsw-alias-bg-base) 0,var(--dsw-alias-bg-base) calc(100% - 110px),transparent 100%)}
  .sb-hero-body{padding:150px 18px 20px;max-width:100%}
  .sb-hero h1{font-size:23px}
  .sb-hero p{font-size:13px}
  .sb-row{gap:9px}
  .sb-row-time{display:none}
  .sb-gallery{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}
  .sb-tiles{gap:8px}
  .sb-md{font-size:14px}
  .sb-md h1{font-size:21px}
  .sb-md h2{font-size:17px}
  .sb-md th,.sb-md td{padding:8px 10px;min-width:84px}
  .sb-cover img{max-height:250px}
}
`

    function activeLocale(svc) {
      try {
        const s = typeof svc.getLocale === 'function' ? svc.getLocale() : svc.getSnapshot()
        return String(s?.active || 'en')
      } catch { return 'en' }
    }
    function useLocale(ctx) {
      const svc = ctx.locale
      const [locale, setLocale] = useState(() => activeLocale(svc))
      useEffect(() => {
        if (typeof svc.subscribe !== 'function') return undefined
        return svc.subscribe(() => setLocale(activeLocale(svc)))
      }, [svc])
      const lang = String(locale || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'
      const dict = DICTS[lang] || DICTS.en
      const t = useCallback((key, params) => {
        let s = dict[key] ?? DICTS.en[key] ?? key
        if (params) for (const k of Object.keys(params)) s = s.replace('{' + k + '}', String(params[k]))
        return s
      }, [lang])
      return { t, lang }
    }

    function imageURL(path) { return ENDPOINT + '/image?path=' + encodeURIComponent(path) }

    function makeModel(data, t, lang) {
      const entries = Array.isArray(data?.entries) ? data.entries : []
      const files = new Map()
      for (const raw of entries) {
        if (!raw || typeof raw.path !== 'string' || raw.skipped) continue
        const file = { ...raw, path: raw.path, type: raw.type || '', text: raw.text || '' }
        file.title = file.text.match(/^# (.+)$/m)?.[1]?.trim() || file.path.split('/').pop().replace(/\.[^.]+$/, '')
        files.set(file.path, file)
      }
      const docs = [...files.values()].filter(d => d.type === 'text' && d.path !== 'AGENTS.md').sort((a, b) => (b.modified || 0) - (a.modified || 0) || (a.path < b.path ? -1 : 1))
      const creations = 'me/creations/README.md', assetsPath = 'me/assets/README.md'
      const projectRows = files.has(creations) ? tableRows(files.get(creations).text, creations, files) : []
      const projects = projectRows.filter(p => files.get(p.link.target)?.text.trim() && p.link.target !== 'me/ideas/ai-creator.md').map(p => ({
        path: p.link.target, name: p.link.name, title: p.cells[1]?.text || p.link.name, detail: p.cells.slice(2).map(c => c.text).filter(Boolean).join(' · '), date: /^20\d\d-\d\d-\d\d$/.test(p.cells[0]?.text || '') ? p.cells[0].text : '',
      }))
      const assetRows = files.has(assetsPath) ? tableRows(files.get(assetsPath).text, assetsPath, files) : []
      const items = assetRows.filter(r => files.has(r.link.target)).map(r => ({
        path: r.link.target, name: r.cells[0]?.text || files.get(r.link.target).title, detail: r.cells[2]?.text || '', usage: r.cells[3]?.text || '', fields: r.cells, raw: r.link.href,
      }))
      const registered = new Set(items.map(i => i.path))
      const galleryImages = items.filter(i => files.get(i.path)?.type?.startsWith('image/'))
      const unregistered = [...files.values()].filter(f => f.type.startsWith('image/') && !registered.has(f.path))
      return { files, docs, projects, items, galleryImages, unregistered, creations, assetsPath }
    }

    function fmtDate(value, lang, withYear) {
      const d = new Date(value)
      if (isNaN(d.getTime())) return ''
      try {
        return new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', withYear ? { year: 'numeric', month: 'short', day: 'numeric' } : { month: '2-digit', day: '2-digit' }).format(d)
      } catch { return d.toISOString().slice(withYear ? 0 : 5, 10).replace(/-/g, '/') }
    }

    function buildArticle(model, path, t, lang) {
      const doc = model.files.get(path)
      if (!doc) return null
      if (doc.type.startsWith('image/')) {
        const item = model.items.find(i => i.path === path)
        return { kind: 'image', doc, item, title: item?.name || doc.title || t('imageTitleFallback'), detail: item?.detail || '' }
      }
      const text = doc.path.endsWith('.txt') ? doc.text : String(doc.text)
      const nextCue = doc.text && (() => {
        const m = doc.text.match(/^\*\*(?:下次先讨论|下一步)\*\*[\s\u3000]*([^\n]+)/m)
        if (!m) return ''
        const firstClause = m[1].split(/[，。；！？]/)[0]
        return firstClause.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').trim()
      })()
      const anchor = doc.text && doc.text.match(/^## (.*(?:留下|拟留|计划保留).*)$/m)?.[1]?.trim()
      return { kind: doc.path.endsWith('.txt') ? 'pre' : 'md', doc, text, title: doc.title, nextCue, anchor }
    }

    function Workbench(props) {
      const { t, lang } = props
      const ctx = props.ctx
      const [data, setData] = useState(null)
      const wrapperRef = useRef(null)
      const [error, setError] = useState(false)
      const [busy, setBusy] = useState(false)
      const [route, setRoute] = useState({ page: 'home', doc: null, anchor: '', parent: null })
      const [query, setQuery] = useState('')
      const [searchOpen, setSearchOpen] = useState(false)
      const [copied, setCopied] = useState(false)
      const mainRef = useRef(null)
      const inputRef = useRef(null)
      const oldTitle = useRef(null)
      const model = useMemo(() => data ? makeModel(data, t, lang) : null, [data])

      const load = useCallback(async (initial) => {
        if (!initial) setBusy(true)
        try {
          const res = await fetch(ENDPOINT + '/index.json', { credentials: 'same-origin', cache: 'no-store' })
          if (!res.ok) throw new Error('HTTP ' + res.status)
          const json = await res.json()
          setError(false); setData(json)
        } catch (e) { console.error('[seedbank-workbench]', e); setError(true) }
        finally { if (!initial) setBusy(false) }
      }, [])
      useEffect(() => { load(true) }, [load])

      const pages = useMemo(() => ({
        home: { label: t('home'), icon: 'film' },
        create: { label: t('create'), icon: 'film' },
        assets: { label: t('assets'), icon: 'cube' },
        library: { label: t('library'), icon: 'book' },
      }), [lang])

      useEffect(() => {
        if (!model) return undefined
        if (route.page === 'search' && searchOpen && inputRef.current) inputRef.current.focus()
        const a = route.doc ? buildArticle(model, route.doc, t, lang) : null
        if (!oldTitle.current) oldTitle.current = document.title
        document.title = (a?.title || pages[route.page]?.label || t('title')) + ' · Seedbank'
        if (mainRef.current) mainRef.current.scrollTop = 0
        if (a && route.anchor) {
          requestAnimationFrame(() => {
            const root = mainRef.current
            if (!root) return
            const headings = [...root.querySelectorAll('[id]')]
            const target = headings.find(el => el.id === route.anchor) || headings.find(el => el.id === slug(route.anchor))
            if (target) target.scrollIntoView({ block: 'start' })
          })
        }
        return undefined
      }, [route, model, searchOpen, lang])
      useEffect(() => () => {
        if (oldTitle.current && document.title.includes(' · Seedbank')) document.title = oldTitle.current
      }, [])

      const openDoc = useCallback((path, anchor = '', parent = null, fromSearch = false) => {
        setRoute({ page: fromSearch ? 'search' : (parent || route.page), doc: path, anchor: anchor || '', parent })
        setCopied(false)
      }, [route.page])
      const go = useCallback((page) => { setRoute({ page, doc: null, anchor: '', parent: null }); setSearchOpen(false); setQuery('') }, [])
      const goSearch = useCallback(() => {
        setRoute(r => ({ page: 'search', doc: null, anchor: '', parent: null }))
        setSearchOpen(true)
        setTimeout(() => inputRef.current?.focus(), 0)
      }, [])

      if (error && !data) return h('div', { className: 'sb-root' }, h('style', null, CSS), h('div', { className: 'sb-state', role: 'alert' },
        h('span', { className: 'sb-glyph' }, h(Icon, { name: 'note', size: 22 })),
        h('h2', null, t('loadErrorTitle')), h('p', null, t('loadErrorBody')),
        h('button', { type: 'button', className: 'sb-btn primary', onClick: () => load(true) }, t('refresh'))))
      if (!data) return h('div', { className: 'sb-root' }, h('style', null, CSS), h('div', { className: 'sb-state', role: 'status' }, h('span', { className: 'sb-spinner' }), h('p', null, t('loading'))))

      const page = route.page, items = model.items, docs = model.docs
      const mctx = { files: model.files, path: '', imageURL, t, openDoc: (p, a) => openDoc(p, a, 'library') }
      const article = route.doc ? buildArticle(model, route.doc, t, lang) : null
      const currentParent = article ? (route.parent || 'library') : page

      function Hero() {
        const project = model.projects[0]
        if (!project) return h('div', { className: 'sb-state' }, h('h2', null, t('title')), h('p', null, t('noWorks')))
        const art = project.path.replace(/\.md$/, '.png')
        const artDoc = model.files.get(art)
        const a = buildArticle(model, project.path, t, lang)
        const cue = a?.nextCue
        const id = project.path.split('/').pop().replace(/\.md$/, '').replaceAll('-', ' ').toUpperCase()
        return h('section', { className: 'sb-hero', 'aria-label': t('currentWork') },
          artDoc && h('img', { className: 'sb-hero-art', src: imageURL(art), alt: '', decoding: 'async' }),
          h('div', { className: 'sb-hero-body' },
            h('div', { className: 'sb-eyebrow' }, h('i'), t('currentWork'), h('b'), h('span', { dir: 'ltr' }, id)),
            h('h1', null, project.name || project.title),
            cue
              ? h('p', null, h('span', { className: 'sb-cue-label' }, t('nextStep')), cue)
              : h('p', null, project.detail),
            h('div', { className: 'sb-actions' },
              h('button', { className: 'sb-btn primary', type: 'button', onClick: () => openDoc(project.path, '', 'home') }, t('viewPlan'), h(Icon, { name: 'arrow', size: 16 })),
              a?.anchor && h('button', { className: 'sb-btn', type: 'button', onClick: () => openDoc(project.path, a.anchor, 'home') }, h(Icon, { name: 'cube', size: 15 }), t('plannedAssets')))))
      }

      function highlightText(text, q, lang) {
        if (!q) return text
        const lower = text.toLocaleLowerCase(lang === 'zh' ? 'zh' : 'en')
        const needle = q.toLocaleLowerCase(lang === 'zh' ? 'zh' : 'en')
        const i = lower.indexOf(needle)
        if (i < 0) return text
        return h(Fragment, null, text.slice(0, i), h('mark', null, text.slice(i, i + needle.length)), text.slice(i + needle.length))
      }

      function Row({ doc, label, sub, cat, date, parent = 'library', fromSearch, icon, highlight }) {
        const [category, defaultIcon] = describe(doc.path)
        const title = label || doc.title
        const excerpt = highlight && sub ? highlightText(sub, query, lang) : sub
        return h('li', null, h('button', { type: 'button', className: 'sb-row', onClick: () => openDoc(doc.path, '', parent, fromSearch) },
          h('span', { className: 'sb-glyph sb-glyph-' + (icon || defaultIcon) }, h(Icon, { name: icon || defaultIcon, size: 17 })),
          h('span', { className: 'sb-row-body' }, h('span', { className: 'sb-row-title' }, title), excerpt && h('span', { className: 'sb-row-sub sb-hit' }, excerpt)),
          cat !== false && h('span', { className: 'sb-row-cat' }, t(category)),
          date && h('time', { className: 'sb-row-time' }, date),
          h(Icon, { name: 'next', size: 15 })))
      }

      function Tile({ item, showMeta, parent = 'assets' }) {
        const file = model.files.get(item.path)
        if (!file) return null
        const img = file.type.startsWith('image/')
        const label = item.name || file.title
        return h('button', { type: 'button', className: 'sb-tile', onClick: () => openDoc(file.path, '', parent) },
          h('span', { className: 'sb-thumb' }, img ? h('img', { src: imageURL(file.path), alt: '', loading: 'lazy', decoding: 'async' }) : h(Icon, { name: 'note', size: 40 })),
          h('strong', null, label),
          showMeta && item.detail && h('small', null, item.detail))
      }

      function Home() {
        const recent = docs.filter(d => !d.path.endsWith('README.md') && !d.path.includes('/assets/') && d.path !== model.projects[0]?.path && !d.path.endsWith('.txt')).slice(0, 5)
        const images = model.galleryImages.filter(i => !/^旧版/.test(i.name)).slice(0, 3)
        return h(Fragment, null, h(Hero),
          h('div', { className: 'sb-columns' },
            h('section', { className: 'sb-section' },
              h('div', { className: 'sb-section-head' }, h('h2', null, t('recentNotes')), h('button', { type: 'button', className: 'sb-link', onClick: () => go('library') }, t('allNotes'), h(Icon, { name: 'arrow', size: 14 }))),
              recent.length ? h('ul', { className: 'sb-list' }, recent.map(d => h(Row, { key: d.path, doc: d, date: fmtDate(d.modified, lang, false), parent: 'home' }))) : h('p', { className: 'sb-empty' }, t('empty'))),
            h('section', { className: 'sb-section' },
              h('div', { className: 'sb-section-head' }, h('h2', null, t('myAssets')), h('button', { type: 'button', className: 'sb-link', onClick: () => go('assets') }, t('allAssets'), h(Icon, { name: 'arrow', size: 14 }))),
              images.length ? h('div', { className: 'sb-tiles' }, images.map(i => h(Tile, { key: i.path, item: i, parent: 'home' }))) : h('p', { className: 'sb-empty' }, t('empty')))))
      }

      function CreatePage() {
        const projectPaths = new Set(model.projects.map(p => p.path))
        const more = docs.filter(d => d.path.startsWith('me/creations/') && d.path !== model.creations && !projectPaths.has(d.path) && !d.path.endsWith('README.md'))
        const ideas = docs.filter(d => describe(d.path)[0] === 'categoryIdea' && !d.path.endsWith('/README.md'))
        const results = docs.filter(d => d.path.startsWith('me/results/') && !d.path.endsWith('README.md'))
        return h(Fragment, null,
          h('div', { className: 'sb-intro' }, h('h1', null, t('create')), h(MyMeta)),
          model.projects.length ? h('section', { className: 'sb-group' }, h('h2', null, t('planGroup')),
            h('ul', { className: 'sb-list' }, model.projects.map(p => h(Row, { key: p.path, doc: model.files.get(p.path), label: p.title || p.name, sub: p.name !== p.title ? p.name : undefined, cat: false, parent: 'create', date: /^20\d\d-\d\d-\d\d$/.test(p.date) ? p.date : '' })))) : null,
          more.length ? h('section', { className: 'sb-group' }, h('h2', null, t('moreCreations')), h('ul', { className: 'sb-list' }, more.map(d => h(Row, { key: d.path, doc: d, parent: 'create' })))) : null,
          ideas.length ? h('section', { className: 'sb-group' }, h('h2', null, t('ideasGroup')), h('ul', { className: 'sb-list' }, ideas.map(d => h(Row, { key: d.path, doc: d, parent: 'create' })))) : null,
          results.length ? h('section', { className: 'sb-group' }, h('h2', null, t('resultsGroup')), h('ul', { className: 'sb-list' }, results.map(d => h(Row, { key: d.path, doc: d, parent: 'create' })))) : null,
          !model.projects.length && !more.length && !ideas.length && !results.length ? h('p', { className: 'sb-empty' }, t('empty')) : null)
      }

      function Library() {
        const groups = [
          ['groupCreate', ['me/creations/', 'me/ideas/', 'me/results/', 'me/inbox.md']],
          ['groupWorld', ['world/']],
          ['groupConversations', ['conversations/']],
          ['groupPersonal', ['me/linyuan/', 'me/README.md', 'me/assets/', 'README.md']],
        ]
        const used = new Set()
        const out = groups.map(([key, prefixes]) => {
          const matched = docs.filter(d => !used.has(d.path) && prefixes.some(p => d.path.startsWith(p)))
          matched.forEach(d => used.add(d.path))
          return matched.length ? h('section', { key, className: 'sb-group' }, h('h2', null, t(key)), h('ul', { className: 'sb-list' }, matched.map(d => h(Row, { key: d.path, doc: d, date: fmtDate(d.modified, lang, false), parent: 'library' })))) : null
        })
        const rest = docs.filter(d => !used.has(d.path))
        if (rest.length) out.push(h('section', { key: 'other', className: 'sb-group' }, h('h2', null, t('groupOther')), h('ul', { className: 'sb-list' }, rest.map(d => h(Row, { key: d.path, doc: d, date: fmtDate(d.modified, lang, false), parent: 'library' })))))
        return h(Fragment, null, h('div', { className: 'sb-intro' }, h('h1', null, t('library')), h(MyMeta)),
          docs.length ? out : h('p', { className: 'sb-empty' }, t('emptyLibrary')))
      }

      function Assets() {
        const textItems = items.filter(i => !model.files.get(i.path)?.type?.startsWith('image/'))
        const hasIndex = model.files.has(model.assetsPath)
        return h(Fragment, null,
          h('div', { className: 'sb-intro' }, h('h1', null, t('assets')),
            h('div', { className: 'sb-tools' }, h(MyMeta), hasIndex && h('button', { type: 'button', className: 'sb-link', onClick: () => openDoc(model.assetsPath, '', 'assets') }, t('assetIndex'), h(Icon, { name: 'arrow', size: 14 })))),
          model.galleryImages.length ? h('section', { className: 'sb-group' }, h('h2', null, t('groupGallery')), h('div', { className: 'sb-gallery' }, model.galleryImages.map(i => h(Tile, { key: i.path, item: i, showMeta: true })))) : null,
          model.unregistered.length ? h('section', { className: 'sb-group' }, h('h2', null, t('groupUnregistered')), h('div', { className: 'sb-gallery' }, model.unregistered.map(f => h(Tile, { key: f.path, item: { path: f.path, name: f.path.split('/').pop(), detail: f.title === f.path.split('/').pop() ? '' : f.title } })))) : null,
          textItems.length ? h('section', { className: 'sb-group' }, h('h2', null, t('groupOther')), h('ul', { className: 'sb-list' }, textItems.map(i => h(Row, { key: i.path, doc: model.files.get(i.path), label: i.name, sub: i.detail, parent: 'assets' })))) : null,
          !model.galleryImages.length && !model.unregistered.length && !textItems.length ? h('p', { className: 'sb-empty' }, t('emptyAssets')) : null)
      }

      function Search() {
        const q = query.trim().toLowerCase()
        const matches = q ? docs.filter(d => (d.title + ' ' + d.path + ' ' + d.text).toLowerCase().includes(q)).sort((a, b) => Number(b.title.toLowerCase().includes(q)) - Number(a.title.toLowerCase().includes(q))) : []
        const images = q ? items.filter(i => !model.files.get(i.path)?.type?.startsWith('text') && (i.name + ' ' + i.path + ' ' + (model.files.get(i.path)?.title || '')).toLowerCase().includes(q)) : []
        const resultRows = []
        for (const i of images) {
          const f = model.files.get(i.path)
          resultRows.push(h(Row, { key: 'i' + i.path, doc: f, label: i.name, sub: i.detail, icon: 'image', parent: 'search', fromSearch: true, highlight: true }))
        }
        for (const d of matches) {
          const pos = d.text.toLowerCase().indexOf(q)
          let excerpt = ''
          if (pos >= 0) excerpt = d.text.slice(Math.max(0, pos - 18), pos + q.length + 40).replace(/[#*|>`]/g, '').replace(/\s+/g, ' ').trim()
          resultRows.push(h(Row, { key: 'd' + d.path, doc: d, sub: excerpt || d.path, cat: false, date: fmtDate(d.modified, lang, false), parent: 'search', fromSearch: true, highlight: true }))
        }
        return h(Fragment, null,
          h('div', { className: 'sb-intro' }, h('h1', null, t('search')), h(MyMeta)),
          h('div', { className: 'sb-search-head' },
            h(Icon, { name: 'search', size: 18 }),
            h('input', { ref: inputRef, type: 'search', value: query, placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder'), autoComplete: 'off', spellCheck: false, onChange: (e) => setQuery(e.target.value) }),
            query && h('button', { type: 'button', className: 'sb-btn ghost', onClick: () => { setQuery(''); inputRef.current?.focus() }, 'aria-label': t('clearSearch') }, h(Icon, { name: 'close', size: 16 }))),
          !q ? h('p', { className: 'sb-hint' }, t('searchHint'))
            : !resultRows.length ? h('div', { className: 'sb-state' }, h('p', null, t('searchEmpty')))
            : h('div', null, h('p', { className: 'sb-count', 'aria-live': 'polite' }, t('searchCount', { count: resultRows.length })), h('ul', { className: 'sb-list sb-search-results' }, resultRows)))
      }

      function MyMeta() {
        return h('span', { className: 'sb-meta' }, h('i'), t('readOnly'), ' · ', t('updated', { time: new Date(data.readAt).toLocaleTimeString(lang === 'zh' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit' }) }))
      }

      function Article() {
        if (!article) return h('div', { className: 'sb-state' }, h('h2', null, t('noResultsTitle')), h('p', null, t('notFoundBody')), h('button', { type: 'button', className: 'sb-btn primary', onClick: () => go('library') }, t('openLibrary')))
        const parentLabel = pages[currentParent]?.label || t('library')
        const back = () => { if (page === 'search' && query.trim()) { setRoute(r => ({ ...r, doc: null })); setTimeout(() => inputRef.current?.focus(), 0) } else go(currentParent) }
        const crumb = h('div', { className: 'sb-crumb' },
          h('button', { type: 'button', className: 'sb-btn ghost', style: { paddingLeft: 0 }, onClick: back }, h(Icon, { name: 'back', size: 15 }), page === 'search' && query.trim() ? t('backSearch') : parentLabel),
          h('span', { className: 'sb-meta', dir: 'ltr', style: { overflowWrap: 'anywhere' } }, article.doc.path))
        if (article.kind === 'image') {
          const copy = async () => { try { await navigator.clipboard.writeText(article.doc.path); setCopied(true) } catch (e) { /* unavailable */ } }
          return h('article', { className: 'sb-article' }, crumb,
            h('h1', { style: { fontSize: 25, margin: '0 0 8px', fontWeight: 600, letterSpacing: '-.3px' } }, article.title),
            h('div', { className: 'sb-imagearticle' },
              h('div', { className: 'sb-imageframe' }, h('img', { src: imageURL(article.doc.path), alt: article.title, decoding: 'async' })),
              h('div', { className: 'sb-imageinfo' }, h('p', null, article.detail || t('imageOnly')),
                h('div', { className: 'sb-imageactions' },
                  h('button', { className: 'sb-btn', type: 'button', onClick: copy }, h(Icon, { name: 'copy', size: 15 }), copied ? t('copied') : t('copyPath')),
                  h('button', { className: 'sb-btn primary', type: 'button', onClick: () => window.open(imageURL(article.doc.path), '_blank', 'noopener,noreferrer') }, h(Icon, { name: 'image', size: 15 }), t('original'))))))
        }
        return h('article', { className: 'sb-article' }, crumb,
          !article.text.trim() ? h('p', { className: 'sb-empty' }, t('emptyDoc'))
            : article.kind === 'pre' ? h('pre', { className: 'sb-preplain' }, article.text) : h(Markdown, { text: article.text, ctx: { ...mctx, path: article.doc.path } }))
      }

      function body() {
        if (article) return h(Article)
        if (page === 'create') return h(CreatePage)
        if (page === 'assets') return h(Assets)
        if (page === 'library') return h(Library)
        if (page === 'search') return h(Search)
        return h(Home)
      }

      return h('div', { className: 'sb-root', ref: wrapperRef, onKeyDown: (e) => { if (e.key === 'Escape' && page === 'search' && !article) { setSearchOpen(false); setQuery('') } } },
        h('style', null, CSS),
        h('header', { className: 'sb-header' },
          h('div', { className: 'sb-brand' }, h('span', { className: 'sb-brandline' }, h('span', { style: { color: 'var(--dsw-alias-brand-primary)', display: 'inline-flex' }, className: 'sb-navicon' }, h(Icon, { name: 'logo', size: 27 })), h('strong', null, 'Seedbank')), h('span', null, t('title'))),
          h('nav', { className: 'sb-nav', 'aria-label': t('workspaceLabel') }, ['home', 'create', 'assets', 'library'].map(p => h('button', { key: p, type: 'button', 'aria-current': article ? (currentParent === p ? 'page' : undefined) : (page === p ? 'page' : undefined), onClick: () => go(p) }, pages[p].label))),
          h('div', { className: 'sb-tools' },
            h('button', { type: 'button', className: 'sb-searchbtn', onClick: goSearch, 'aria-label': t('search') }, h(Icon, { name: 'search', size: 16 }), h('span', null, t('search'))),
            h('button', { type: 'button', className: 'sb-refresh', onClick: () => load(false), disabled: busy, 'aria-label': t('refresh'), title: t('refresh') }, h(Icon, { name: 'refresh', size: 15 }), h('span', null, busy ? t('refreshing') : t('refresh'))))),
        h('main', { className: 'sb-main', ref: mainRef }, h('div', { className: 'sb-wrap' }, body())))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const title = () => {
          const l = String(activeLocale(ctx.locale) || 'en').toLowerCase().startsWith('zh') ? 'zh' : 'en'
          return (DICTS[l] || DICTS.en).title
        }
        // These registrations belong to this plugin's lifetime and leave on unload.
        ctx.effect(() => {
          const dispose = []
          for (const [locale, dict] of Object.entries(DICTS)) {
            // The Locale namespace accepts only flat string dictionaries.
            const plain = Object.fromEntries(Object.entries(dict).filter(([, v]) => typeof v === 'string'))
            dispose.push(ctx.locale.register(NS, locale, plain))
          }
          return () => { for (const off of dispose.splice(0)) off() }
        })
        function LocaleBound(props) { const { t, lang } = useLocale(ctx); return h(Workbench, { ...props, t, lang, ctx }) }
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL, order: 40, label: title,
        }, function SeedbankIcon({ size = 20 }) {
          return h(Icon, { name: 'logo', size, className: 'sb-navicon-svg' })
        }))
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL, label: title,
        }, LocaleBound))
        // Cordis owns ctx.effect and the slot injectors, so unloading this
        // package removes only its dictionaries, sidebar button and main panel.
      },
    }
  },
})
