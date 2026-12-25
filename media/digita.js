;(() => {
  const t = $('txt')
  const caixa = Object.assign(document.createElement('div'), { id: 'digita', className: 'folha', hidden: true })
  caixa.setAttribute('role', 'listbox')
  $('menu').after(caixa)
  const espelho = Object.assign(document.createElement('div'), { id: 'espelho' })
  espelho.setAttribute('aria-hidden', 'true')
  $('form').append(espelho)

  const NOMES = { '/': 'Comandos', '@': 'Arquivos do projeto', '^': 'Mensagens de antes', '#': 'Tamanhos' }
  const TAMANHOS = [['200k', 'Resume cedo e gasta menos'], ['300k', 'Equilíbrio entre lembrar e gastar'], ['400k', 'Lembra bastante'], ['500k', 'Bom para tarefa longa'], ['1M', 'Lembra quase tudo e gasta mais'], ['auto', 'O Claude escolhe o melhor para o modelo', 'Automático']].map(([poe, sobre, nome = poe]) => ({ poe, sobre, nome }))
  const dados = { '/': null, '@': null, '^': null }
  const pedido = { '/': 0, '@': 0, '^': 0 }
  let n = 0
  let modo = ''
  let q = ''
  let op = []
  let sel = 0
  let calado = false
  let l = []
  let pos = -1
  let rasc = { v: '', a: 0 }

  const sem = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const tambem = (o, b) => (o.apelidos || []).includes(b.replace(/[-_]/g, ''))
  const nota = x => `<p role="status">${esc(x)}</p>`
  const titulo = x => `<h2 role="presentation">${x}</h2>`
  const linha1 = (o, dentro, dica) => `<button type="button" role="option" tabindex="-1" id="dg${op.push(o) - 1}" data-i="${op.length - 1}" title="${esc(dica)}">${dentro}</button>`

  function onde() {
    if (t.selectionStart !== t.selectionEnd) return null
    const antes = t.value.slice(0, t.selectionStart)
    const c = /^\/([^\s/]*)$/.exec(antes)
    if (c) return { de: '/', q: c[1], ini: 0 }
    const s = /^\/autocompact +(\S*)$/.exec(antes)
    if (s) return { de: '#', q: s[1], ini: antes.length - s[1].length }
    const a = /(?:^|[\s(])@(?:"([^"\n]*)|([^\s"@]*))$/.exec(antes)
    const b = a && (a[1] === undefined ? a[2] : a[1])
    return a && { de: '@', q: b, ini: antes.length - b.length - (a[1] === undefined ? 1 : 2) }
  }

  function pergunta1(de, busca) {
    pedido[de] = ++n
    vs.postMessage({ tipo: 'digita', de, q: busca, n })
  }

  const VER = {
    '/'() {
      const d = dados['/']
      if (!d) return nota('Buscando seus comandos…')
      const b = sem(q)
      const nota1 = o => { const nome = sem(o.nome); return nome === b || tambem(o, b) ? 0 : nome.startsWith(b) ? 1 : nome.split(/[:_-]/).some(p => p.startsWith(b)) ? 2 : nome.includes(b) ? 3 : b.length > 2 && sem(o.sobre).includes(b) ? 4 : 9 }
      const um = o => linha1(o, `<b>/${esc(o.nome)}${o.pede ? ` <i>${esc(o.pede)}</i>` : ''}</b><small>${esc(o.sobre)}</small>${o.terminal ? '<em>abre no terminal</em>' : ''}`, `/${o.nome} ${o.pede || ''}\n${o.sobre}`)
      const falha = d.erro ? nota('Não consegui ler todos os seus comandos.') : ''
      if (b) {
        const v = d.lista.map(o => [nota1(o), o]).filter(x => x[0] < 9).sort((x, y) => x[0] - y[0]).map(x => um(x[1])).join('')
        return falha + (v || nota(`Nenhum comando com “/${q}”. Enter diz o que dá para usar.`))
      }
      const uso = d.lista.filter(o => o.uso).sort((x, y) => y.uso - x.uso).slice(0, 3)
      return falha + [['Usados há pouco', uso], ['Seus', d.lista.filter(o => o.meu && !uso.includes(o))], ['Do Claude', d.lista.filter(o => !o.meu && !uso.includes(o))]].map(([nome, v]) => (v.length ? titulo(nome) + v.map(um).join('') : '')).join('')
    },
    '@'() {
      const d = dados['@']
      if (!d) return nota('Procurando…')
      const b = sem(q.split('/').pop())
      const v = d.n === pedido['@'] ? d.lista : d.lista.filter(o => sem(o.nome).includes(b))
      if (v.length) return v.map(o => linha1(o, `<b>${esc(o.nome)}</b><small>${esc(o.pasta)}</small>`, (o.pasta ? o.pasta + '/' : '') + o.nome)).join('')
      return nota(d.n !== pedido['@'] ? 'Procurando…' : d.erro ? 'Não consegui procurar agora.' : q ? `Nenhum arquivo com “${q}” no nome` : 'Nenhum arquivo nesta pasta')
    },
    '#'() {
      const v = TAMANHOS.filter(o => sem(o.nome).startsWith(sem(q))).map(o => linha1(o, `<b>${o.nome}</b><small>${o.sobre}</small>`, '')).join('')
      return v ? titulo('Resumir a conversa perto de') + v : nota('Escreva de 100k a 1M. Enter manda.')
    },
    '^'() {
      const d = dados['^']
      const v = l.map(o => linha1(o, `<b>${esc(o.txt.slice(0, 240))}</b>`, ''))
      const daqui = l.filter(o => o.daqui).length
      return (!d ? nota('Buscando as de antes…') : d.erro ? nota('Não consegui ler todas as de antes.') : '') + (v.length > daqui ? titulo('Antes, neste projeto') : '') + v.slice(daqui).reverse().join('') + (daqui ? titulo('Desta conversa') : '') + v.slice(0, daqui).reverse().join('')
    },
  }

  function marca() {
    for (const b of caixa.querySelectorAll('[data-i]')) b.setAttribute('aria-selected', +b.dataset.i === sel)
    const b = $('dg' + sel)
    if (!b) return t.removeAttribute('aria-activedescendant')
    t.setAttribute('aria-activedescendant', b.id)
    b.scrollIntoView({ block: 'nearest' })
  }

  function pinta() {
    op = []
    caixa.innerHTML = VER[modo]()
    caixa.setAttribute('aria-label', NOMES[modo])
    sel = modo === '^' ? pos : Math.max(0, Math.min(sel, op.length - 1))
    caixa.hidden = false
    t.setAttribute('aria-controls', 'digita')
    marca()
    if (!sel && modo !== '^') caixa.scrollTop = 0
  }

  function fecha() {
    modo = ''
    caixa.hidden = true
    caixa.textContent = ''
    t.removeAttribute('aria-activedescendant')
    t.removeAttribute('aria-controls')
  }

  function olha() {
    if (modo === '^') fecha()
    const w = onde()
    if (!w) { calado = false; return fecha() }
    if (calado) return
    if (modo === w.de && q === w.q) return
    const abriu = modo !== w.de
    if (abriu && w.de === '@') dados['@'] = null
    ;[modo, q, sel] = [w.de, w.q, 0]
    if (modo === '@' || (abriu && modo === '/')) pergunta1(modo, q)
    pinta()
  }

  function usa(o) {
    const w = onde()
    if (!w) return fecha()
    const fim = t.selectionStart + /^\S*/.exec(t.value.slice(t.selectionStart))[0].length
    const txt = modo === '/' ? `/${o.nome} ` : o.poe
    t.setRangeText(/^\s/.test(t.value.slice(fim)) ? txt.trimEnd() : txt, w.ini, fim, 'end')
    fecha()
    t.oninput()
    if (t.value === '/autocompact ') olha()
  }

  function falas() {
    const ja = new Set()
    const v = []
    const poe = (cru, daqui) => {
      const txt = semAnexo(cru)
      if (txt && !ja.has(txt)) ja.add(txt), v.push({ txt, daqui })
    }
    const h = (dados['^'] || { lista: [] }).lista
    for (const m of [...(info.fila || [])].reverse()) poe(m.txt, true)
    for (const o of h) if (o.daqui) poe(o.txt, true)
    for (const i of [...itens].reverse()) if (i.k === 'voce') poe(i.txt, true)
    for (const o of h) if (!o.daqui) poe(o.txt, false)
    return v
  }

  function anda(d) {
    pos = Math.max(-1, Math.min(l.length - 1, pos + d))
    const x = pos < 0 ? rasc : { v: l[pos].txt, a: l[pos].txt.length }
    t.value = x.v
    t.setSelectionRange(x.a, x.a)
    cresce()
    if (pos < 0) return fecha()
    sel = pos
    if (caixa.hidden) pinta()
    else marca()
  }

  function antes(d) {
    const segue = pos >= 0 && l[pos] && l[pos].txt === t.value
    if (d < 0 && !segue) return false
    if (!segue) {
      pos = -1
      rasc = { v: t.value, a: t.selectionStart }
    }
    const agora = t.value
    l = falas()
    if (segue) pos = l.findIndex(o => o.txt === agora)
    modo = '^'
    pergunta1('^')
    if (l.length) anda(d)
    return true
  }

  function chegaram() {
    const agora = pos < 0 ? undefined : l[pos].txt
    l = falas()
    pos = agora === undefined ? -1 : l.findIndex(o => o.txt === agora)
    if (pos >= 0) return pinta()
    if (t.value !== rasc.v) { fecha(); return t.oninput() }
    if (l.length) return anda(1)
    if (dados['^'].erro) pinta()
    else fecha()
  }

  function naPonta(cima) {
    if (t.selectionStart !== t.selectionEnd) return false
    const i = '<i>\u2060</i>'
    espelho.style.width = t.clientWidth + 'px'
    espelho.innerHTML = i + esc(t.value.slice(0, t.selectionStart)) + i + esc(t.value.slice(t.selectionStart)) + i
    const [a, c, z] = [...espelho.children].map(x => x.offsetTop)
    espelho.textContent = ''
    return c === (cima ? a : z)
  }

  t.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const come = () => { e.preventDefault(); e.stopImmediatePropagation() }
    const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0
    if (!modo) {
      if (d && naPonta(d > 0) && antes(d)) come()
      return
    }
    if (e.key === 'Escape') {
      come()
      if (modo === '^') return anda(-l.length - 1)
      calado = true
      return fecha()
    }
    if (modo === '^') {
      if (d) { come(); if (l.length) anda(d) }
      else if ((e.key === 'Enter' || e.key === 'Tab') && !caixa.hidden) { come(); fecha(); t.oninput() }
      else if (/^(Arrow|Home|End|Page)/.test(e.key)) { fecha(); t.oninput() }
      return
    }
    if (d && op.length) { come(); sel = (sel - d + op.length) % op.length; return marca() }
    if (e.key === 'Enter' && (!op.length || (modo === '/' && tambem(op[sel], sem(q))) || (modo === '/' ? op[sel].nome : modo === '#' ? op[sel].poe : op[sel].poe.slice(1, -1)) === q)) return fecha()
    if ((e.key === 'Enter' || e.key === 'Tab') && op.length) { come(); usa(op[sel]) }
  }, true)
  t.addEventListener('input', e => { if (!e.isComposing) olha() })
  t.addEventListener('compositionend', olha)
  t.addEventListener('blur', () => { if (modo === '^' && pos >= 0) t.oninput(); if (modo) fecha() })
  document.addEventListener('selectionchange', () => { if (modo && modo !== '^' && !onde()) fecha() })
  caixa.onmousedown = e => e.preventDefault()
  caixa.onmousemove = e => { const b = e.target.closest('[data-i]'); if (b && modo !== '^' && +b.dataset.i !== sel) { sel = +b.dataset.i; marca() } }
  caixa.onclick = e => {
    const b = e.target.closest('[data-i]')
    if (!b) return
    if (modo !== '^') return usa(op[+b.dataset.i])
    anda(+b.dataset.i - pos)
    fecha()
    t.oninput()
  }

  addEventListener('message', ({ data: m }) => {
    if (m.t === 'digita') {
      if (m.n !== pedido[m.de]) return
      const era = m.de === '/' && op[sel]
      dados[m.de] = m
      if (modo !== m.de) return
      if (modo === '^') return chegaram()
      pinta()
      const i = era ? op.findIndex(o => o.nome === era.nome) : -1
      if (i > 0) { sel = i; marca() }
    } else if (modo && (t.disabled || ['volta', 'parou', 'poe', 'cola'].includes(m.t))) fecha()
  })

  const acoes = MENUS.acoes
  MENUS.acoes = () => acoes().replace('<hr>', () => item('data-digita', 'Usar um comando', 'Os seus e os do Claude. Também abre com “/”') + '<hr>')
  $('menu').addEventListener('click', e => {
    if (!e.target.closest('[data-digita]')) return
    e.stopPropagation()
    abreMenu(null)
    if (t.disabled) return
    t.focus()
    if (t.value.startsWith('/')) t.setSelectionRange(1, 1)
    else t.setRangeText('/', 0, 0, 'end')
    t.oninput()
    calado = false
    olha()
  }, true)
  const convite = globalThis.convite = () => { t.placeholder = planoNaTela() ? 'Escreva o que mudar no plano' : info.pede && info.pede.motivo ? 'Se não permitir, escreva aqui o motivo' : `Escreva para o ${info.deepseek ? 'DeepSeek' : 'Claude'}` + (innerWidth < 520 ? '' : '  ·  / comandos  ·  @ arquivos') }
  addEventListener('resize', convite)
  convite()
})()
