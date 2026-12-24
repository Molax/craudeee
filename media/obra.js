const obra = (() => {
  const VAGAS = 24
  const svg = d => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`
  const LUPA = svg('<circle cx="7" cy="7" r="4"/><path d="m10 10 3 3"/>')
  const GENTE = svg('<circle cx="8" cy="5.5" r="2.5"/><path d="M3.5 13c.6-2.4 2.3-3.6 4.5-3.6s3.9 1.2 4.5 3.6"/>')
  const TERM = svg('<path d="m3 5 3 3-3 3M8 11h5"/>')
  const ICONE = {
    leitura: LUPA, busca: LUPA, comando: TERM, ajudante: GENTE,
    'edição': svg('<path d="m3 13 .7-3 6.8-6.8a1.4 1.4 0 0 1 2 2L5.8 12z"/>'),
    pesquisa: svg('<circle cx="8" cy="8" r="5.2"/><path d="M2.8 8h10.4M8 2.8c3 3 3 7.4 0 10.4M8 2.8c-3 3-3 7.4 0 10.4"/>'),
    pergunta: svg('<path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5a1.5 1.5 0 0 1-1.5 1.5H7l-3 2.5V11A1.5 1.5 0 0 1 3 9.5z"/>'),
    fundo: svg('<circle cx="8" cy="8" r="5.2"/><path d="M8 5v3.2l2 1.3"/>'),
  }
  const OUTRO = svg('<path d="M8 2.8 9.3 6.7 13.2 8 9.3 9.3 8 13.2 6.7 9.3 2.8 8l3.9-1.3z"/>')
  const marca = (cls, diz, d) => `<svg class="${cls}" viewBox="0 0 16 16" role="img" aria-label="${diz}">${d}</svg>`
  const FEITO = marca('sim', 'feito', '<path d="m3.5 8.5 3 3 6-7"/>')
  const ERRO = marca('nao', 'deu erro', '<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>')
  const DESVIO = marca('', 'não rodou', '<path d="M3 11.5V9a3 3 0 0 1 3-3h7M10.5 3.5 13 6l-2.5 2.5"/>')
  const GIRA = '<i class="ob-g" role="img" aria-label="trabalhando"></i>'
  const CORTADO = marca('', 'cancelado', '<circle cx="8" cy="8" r="5.2"/><path d="m4.4 11.6 7.2-7.2"/>')
  const ANDA = { indo: 'cancelando…', passo: 'vai parar no próximo passo', nao: 'não parou', ok: 'cancelado', fim: 'já tinha terminado' }

  const nomeDe = p => p.nome.split(/[\\/]/).pop()
  const juntos = l => { const u = [...new Set(l)]; return u.length > 2 ? `${u[0]} e mais ${u.length - 1}` : u.join(' e ') }
  const conta = p => { const r = resultados.get(p.id) || {}; return r.erro ? [0, 0] : r.mais !== undefined ? [r.mais, r.menos] : p.mais !== undefined ? [p.mais, p.menos] : undefined }
  function quadros(mais, menos) {
    const n = Math.min(5, mais + menos)
    const v = Math.min(n - (menos ? 1 : 0), Math.max(mais ? 1 : 0, Math.round((n * mais) / (mais + menos))))
    return n ? `<span class="ob-q" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i${i < v ? ' class="m"' : i < n ? ' class="n"' : ''}></i>`).join('')}</span>` : ''
  }
  const troca = (mais, menos) => (mais ? `<ins>+${mais}</ins>` : '') + (menos ? `<del>−${menos}</del>` : '')

  function estado(p, vivo) {
    const r = resultados.get(p.id)
    if (r) return r.erro ? r.jeito || 'erro' : 'ok'
    if (!vivo) return 'parado'
    const q = info.status === 'waiting' && info.pede && info.pede.id
    return info.status === 'waiting' && (q === p.id || !itens.some(x => x.id && x.id === q)) ? 'espera' : 'indo'
  }
  function junta1(l, vivo) {
    const sai = []
    const solto = (a, i) => !abertos.get('m' + a.id) && ['p' + a.id, 'p' + i.id, 'm' + i.id].some(k => abertos.get(k))
    for (const i of l) {
      const a = sai.at(-1)
      const est = i.k === 'passo' ? estado(i, vivo) : ''
      if (a && a.est === est && i.k === 'passo' && ((i.grupo === 'leitura' && est === 'ok') || (i.grupo === 'ajudante' && /^(ok|indo)$/.test(est))) && a.ps[0].grupo === i.grupo && !solto(a.ps[0], i)) a.ps.push(i)
      else sai.push({ k: i.k, est, ps: [i] })
    }
    return sai
  }

  function lado(p, est) {
    const r = resultados.get(p.id) || {}
    if (est === 'indo') return `${GIRA}<time data-desde="${p.t || 0}">${relogio(p.t)}</time>`
    if (est === 'espera') return '<span class="pede">esperando você</span>'
    if (est === 'parado') return '<span>parou aqui</span>'
    if (est === 'erro') return `<span class="nao">${esc(r.motivo || 'deu erro')}</span>${ERRO}`
    if (est !== 'ok') return `<span>${esc(r.motivo || 'foi por outro caminho')}</span>${DESVIO}`
    const [mais, menos] = (p.arq && conta(p)) || [0, 0]
    const ms = r.t && p.t ? r.t - p.t : 0
    const [n, q] = r.achou || []
    return (n === undefined ? '' : `<span>${!n ? 'nada achado' : q === 'lugar' ? plural(n, 'lugar', 'lugares') : plural(n, 'arquivo', 'arquivos')}</span>`)
      + troca(mais, menos) + quadros(mais, menos) + (ms >= 3000 ? `<span>${tempo(ms)}</span>` : '') + FEITO
  }
  function corpo(p) {
    const d = /^(pesquisa|ajudante)$/.test(p.grupo) && detalhe.passo(p)
    if (d) return `<div class="det aberta">${d.dentro}</div>`
    const r = resultados.get(p.id)
    const del = t => t.split('\n').map(l => `<del>${esc(l) || ' '}</del>`).join('')
    const ins = t => t.split('\n').map(l => `<ins>${esc(l) || ' '}</ins>`).join('')
    const cru = p.grupo === 'busca' ? [p.nome, p.det].filter(Boolean).join('\n') : p.det || p.nome
    return (p.dif ? `<pre class="dif">${p.dif.de ? del(p.dif.de) : ''}${ins(p.dif.para)}</pre>` : p.grupo === 'comando' && p.det ? `<pre class="cmd">${detalhe.comando(cru)}</pre>` : `<pre>${esc(cru)}</pre>`)
      + (r && r.saida && !(p.dif && !r.erro) ? `<pre class="saida${r.erro && (r.jeito || 'erro') === 'erro' ? ' grave' : ''}">${detalhe.cores(r.saida)}</pre>` : '')
  }
  const hora = (t, mais) => (t ? new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...mais }) : '')
  const VISUAL = /\.(png|jpe?g|gif|webp|avif|svg|html?)$/i
  const aoPassar = p => (p.det && /^(leitura|edição)$/.test(p.grupo) ? `data-previa="${esc(p.id)}"${VISUAL.test(p.det) ? ' data-ve' : ''} aria-keyshortcuts="v"` : `data-det="${esc(p.id)}" aria-keyshortcuts="v"`)
  function casca(k, est, icone, texto, direita, dentro, sobre) {
    const aberto = abertos.get(k)
    return `<details class="passo ob ob-${est}" data-k="${k}"${aberto ? ' open' : ''}><summary ${sobre}><span class="ob-i">${icone}</span><span class="ob-t">${texto}</span><span class="ob-r">${direita}</span></summary>${aberto ? dentro() : ''}</details>`
  }
  const fazer = diz => diz.replace(/^(\p{L}+?[aei])ndo(?=\s|$)/u, '$1r').replace(/^Ajudante trabalhando/, 'Chamar um ajudante')
  function umPasso(p, est) {
    const [fez, faz] = p.diz
    return casca('p' + p.id, est, ICONE[p.grupo] || OUTRO, `${esc(est === 'ok' ? fez : est === 'indo' || fez === faz ? faz : fazer(faz))}${p.arq ? ` <span class="ob-a">${esc(p.arq)}</span>` : ''}`, lado(p, est), () => corpo(p), aoPassar(p))
  }
  function varios({ ps, est }) {
    const n = ps.length
    const texto = ps[0].grupo === 'ajudante' ? (est === 'indo' ? `${n} ajudantes trabalhando` : `Chamou ${n} ajudantes`) : `Leu ${esc(juntos(ps.map(nomeDe)))}`
    return casca('m' + ps[0].id, est, ICONE[ps[0].grupo], texto, est === 'indo' ? lado(ps[0], est) : FEITO, () => ps.map(p => umPasso(p, est)).join(''), `data-det="${esc(ps.map(p => p.id).join())}" aria-keyshortcuts="v"`)
  }
  function acabou(i) {
    const p = i.uso && itens.find(x => x.id === i.uso)
    const nome = p ? (p.grupo === 'ajudante' ? p.nome : p.diz[0]) : /[\n|;&$]/.test(i.txt) ? '' : i.txt.slice(0, 90)
    return `${i.erro ? 'Não terminou' : i.tarefa && !i.st ? 'Novidade ao fundo' : 'Terminou ao fundo'}${nome ? ': ' + esc(nome) : ''}`
  }
  function aoFundo(i) {
    return `<div class="ob${i.erro ? ' ob-erro' : ''}"><div class="ob-l"><span class="ob-i">${ICONE.fundo}</span><span class="ob-t">${acabou(i)}</span><span class="ob-r">${i.erro ? ERRO : FEITO}</span></div></div>`
  }
  const PENSA = (diz, v) => `<div class="ob ob-indo"><div class="ob-l"${v === undefined ? '' : ` role="button" tabindex="0" data-pensou="${v}" aria-keyshortcuts="v"`}><span class="ob-i">${OUTRO}</span><span class="ob-t">${diz}</span><span class="ob-r">${GIRA}</span></div></div>`

  function resumo(l) {
    const fez = l.filter(i => i.k === 'passo' && !/^(desvio|voce)$/.test((resultados.get(i.id) || {}).jeito))
    const de = g => fez.filter(p => p.grupo === g)
    const mudou = de('edição').filter(p => !(resultados.get(p.id) || {}).erro)
    const arqs = new Set(mudou.map(p => p.det))
    const [mais, menos] = mudou.map(conta).reduce((t, c) => (c ? [t[0] + c[0], t[1] + c[1]] : t), [0, 0])
    const leu = new Set(de('leitura').map(p => p.det)).size
    const partes = [
      arqs.size && [ICONE['edição'], `${arqs.size === 1 ? esc(nomeDe(mudou[0])) : `${arqs.size} arquivos`} ${troca(mais, menos)}`],
      de('comando').length && [TERM, plural(de('comando').length, 'comando', 'comandos')],
      de('ajudante').length && [GENTE, plural(de('ajudante').length, 'ajudante', 'ajudantes')],
      de('pesquisa').length && [ICONE.pesquisa, 'pesquisou na internet'],
      leu ? [LUPA, `leu ${plural(leu, 'arquivo', 'arquivos')}`] : de('busca').length && [LUPA, 'procurou nos arquivos'],
    ].filter(Boolean).slice(0, 3)
    if (partes.length) return partes.map(([i, t]) => `<span>${i}${t}</span>`).join('')
    const fundo = l.filter(i => i.k === 'fundo')
    return `<span>${fez.length ? plural(fez.length, 'passo', 'passos') : !fundo.length ? 'Anotações' : ICONE.fundo + (fundo.length === 1 ? acabou(fundo[0]) : `${fundo.length} trabalhos ao fundo terminaram`)}</span>`
  }

  function trecho({ l, nova }, vagas) {
    const k = 'g' + l[0].n
    const vivo = nova && /^(busy|waiting)$/.test(info.status)
    const aberto = abertos.has(k) ? abertos.get(k) : tudo
    const bs = [], vistas1 = olhadas(l)
    let usou = 0
    if (vagas || aberto) {
      const ls = junta1(l, vivo)
      const linhas = ls.filter(x => x.k !== 'fala')
      const fica = new Set(aberto ? linhas : linhas.filter((x, i) => i >= linhas.length - vagas || /^(indo|espera)$/.test(x.est)))
      usou = fica.size
      let de = linhas.length ? ls.findIndex(x => fica.has(x)) : 0
      if (de > 0 && ls[de - 1].k === 'fala') de--
      const some = linhas.filter(x => !fica.has(x)).flatMap(x => x.ps)
      if (some.length || abertos.get(k)) bs.push(cabeca1(k, l, aberto, usou, some))
      if (de >= 0) for (const x of ls.slice(de)) {
        const i = x.ps[0]
        if (x.k === 'fala') bs.push(['t' + i.n, guarda1('t' + i.n, '', () => `<div class="nota ob-f">${linha(i.txt)}${i.t ? `<time>${hora(i.t)}</time>` : ''}</div>`)])
        else if (!fica.has(x)) continue
        else if (x.k === 'fundo') bs.push(['on' + i.n, guarda1('on' + i.n, '', () => aoFundo(i))])
        else {
          const abre = x.ps.length > 1 ? [abertos.get('m' + i.id), ...x.ps.map(p => abertos.get('p' + p.id))] : [abertos.get('p' + i.id)]
          const fotos = olhadas(x.ps), ultima = fotos.includes(vistas1.at(-1))
          bs.push(['o' + i.id, guarda1('o' + i.id, [x.est, x.ps.length, ...abre, ultima, ...fotos.map(vistasDe)].join(), () => (x.ps.length > 1 ? varios(x) : umPasso(i, x.est)) + olhou(fotos, ultima))])
        }
      }
    }
    if (!bs.length) bs.unshift(cabeca1(k, l, aberto, false, []))
    return { bs, usou }
  }
  function cabeca1(k, l, aberto, mais, some) {
    const feitos = l.filter(i => i.k === 'passo' && resultados.has(i.id)).length
    return [k, guarda1(k, [l.length, feitos, aberto, mais && some.length].join(), () => `<button class="ob-h" data-obra="${k}" aria-expanded="${!!aberto}">${SETA}${mais ? `<span>${aberto ? 'mostrar menos' : `mais ${plural(some.length, 'passo', 'passos')}`}</span>${aberto ? '' : resumo(some)}` : resumo(l)}</button>`)]
  }
  function arruma(out) {
    let vagas, vez
    const sai = []
    for (const x of out.reverse()) {
      if (!x.l) { sai.push(x); continue }
      if (vagas === undefined || x.vez !== vez) vagas = VAGAS, vez = x.vez
      const { bs, usou } = trecho(x, vagas)
      vagas = Math.max(0, vagas - usou)
      sai.push(...bs.reverse())
    }
    return sai.reverse()
  }
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-corta]')
    if (x) {
      for (const t of time) if (t.alvo === x.dataset.corta) t.x = { st: 'indo' }
      vs.postMessage({ tipo: 'corta', id: x.dataset.corta })
      return pinta()
    }
    const b = e.target.closest('[data-obra]')
    if (!b) return
    const k = b.dataset.obra
    if (k === 'equipe') {
      revejo = !revejo
      return pinta()
    }
    abertos.set(k, b.getAttribute('aria-expanded') !== 'true')
    desenha()
    const n = document.querySelector(`[data-obra="${k}"]`)
    if (n) n.focus()
  })
  document.addEventListener('toggle', e => {
    const d = e.target
    if (!d.classList || !d.classList.contains('ob') || !d.contains(document.activeElement)) return
    setTimeout(() => { const n = !d.isConnected && document.querySelector(`.ob[data-k="${CSS.escape(d.dataset.k)}"] > summary`); if (n) n.focus({ preventScroll: true }) })
  }, true)

  let time = []
  let molde = ''
  let revejo = false
  const feitas = new Map()
  const MARCA = { roda: GIRA, pronto: FEITO, falhou: ERRO, parou: DESVIO, cancelado: CORTADO }
  const DIZ = { falhou: 'não terminou', parou: 'parou antes de terminar', cancelado: 'cancelado' }

  const andam = () => {
    const fim = time.filter(x => x.st !== 'roda').length, nao = time.filter(x => x.st === 'falhou' || x.st === 'parou').length
    const so = tipo => time.every(x => x.tipo === tipo)
    const cortados = time.filter(x => x.st === 'cancelado').length
    return { fim, nao, quem: so('comando') ? 'Ao fundo' : 'Ajudantes', n: `${fim - nao - cortados} de ${time.length}`, diz: (nao ? `, ${nao} não ${nao === 1 ? 'terminou' : 'terminaram'}` : '') + (cortados ? `, ${cortados} ${cortados === 1 ? 'cancelado' : 'cancelados'}` : '') || (time.length === 1 ? ' pronto' : ' prontos') }
  }
  function poe(x, c, v) {
    if (x.v[c] === v) return
    x.v[c] = v
    if (c === 'st') { x.li.className = v; x.st.innerHTML = MARCA[v] } else x[c].textContent = v
  }
  function linhaNova() {
    const li = document.createElement('li')
    li.innerHTML = '<span></span><b></b><em></em><small></small><span class="num"></span><time></time>'
    const [st, nome, faz, onde, gasto, quando] = li.children
    return { li, st, nome, faz, onde, gasto, quando, v: {} }
  }
  function beira(l) {
    const sobra = l.scrollHeight - l.clientHeight
    l.classList.toggle('mais', sobra - l.scrollTop > 4)
    if (sobra > 4) l.tabIndex = 0
    else l.removeAttribute('tabindex')
  }
  function pinta() {
    const raiz = document.getElementById('equipe'), [lista, cab] = raiz.children, [quem, barra, dir] = cab.children
    const c = andam(), todos = c.fim === time.length
    raiz.hidden = !time.length || (todos && !c.nao && !revejo && info.status === 'idle')
    if (raiz.hidden) return
    const fim = time.filter(x => x.st !== 'roda')
    const aberta = revejo
    cab.title = aberta ? '' : time.map(x => x.nome).slice(0, 12).join('\n')
    const escreve = (el, t) => { if (el.textContent !== t) el.textContent = t }
    cab.setAttribute('aria-expanded', aberta)
    raiz.classList.toggle('acabou', todos)
    escreve(quem, c.quem)
    escreve(dir.children[0], c.n)
    escreve(dir.children[1], c.diz)
    barra.firstChild.style.transform = `scaleX(${c.fim / time.length})`
    let mudou = lista.hidden && aberta
    lista.hidden = !aberta
    if (!aberta) return
    const ids = new Set(time.map(x => x.id))
    for (const [id, x] of feitas) if (!ids.has(id)) { x.li.remove(); feitas.delete(id); mudou = true }
    let antes = null
    for (const t of [...time.filter(x => x.st === 'roda'), ...fim]) {
      let x = feitas.get(t.id)
      if (!x) { feitas.set(t.id, (x = linhaNova())); mudou = true }
      poe(x, 'st', t.st)
      poe(x, 'nome', t.nome)
      poe(x, 'faz', t.st === 'roda' ? (t.x && ANDA[t.x.st]) || t.faz || (t.tipo === 'comando' ? 'comando' : '') : DIZ[t.st] || '')
      x.li.classList.toggle('dito', t.st === 'roda' && !!(t.x && t.x.st))
      const pode = t.st === 'roda' && !!t.x && (!t.x.st || t.x.st === 'nao')
      if (pode && !x.corta) {
        x.li.insertAdjacentHTML('beforeend', '<button class="corta" title="Cancelar este ajudante"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg></button>')
        x.corta = x.li.lastElementChild
      }
      if (x.corta) x.corta.hidden = !pode
      if (pode) {
        x.corta.dataset.corta = t.alvo
        x.corta.setAttribute('aria-label', 'Cancelar o ajudante ' + t.nome)
      }
      poe(x, 'onde', t.onde || '')
      poe(x, 'gasto', t.vivo ? mil(t.vivo) + '/min' : '')
      if (t.st === 'roda' && t.t) x.quando.dataset.desde = t.t
      else delete x.quando.dataset.desde
      escreve(x.quando, t.st === 'roda' ? relogio(t.t) : t.dur >= 3000 ? tempo(t.dur) : '')
      const lugar = antes ? antes.nextSibling : lista.firstChild
      if (lugar !== x.li) lista.insertBefore(x.li, lugar)
      antes = x.li
    }
    if (mudou) beira(lista)
  }
  document.addEventListener('scroll', e => { if (e.target.id === 'eq-l') beira(e.target) }, { passive: true, capture: true })
  addEventListener('resize', () => { const l = document.getElementById('eq-l'); if (l) beira(l) })
  addEventListener('message', ({ data: m }) => {
    if (m.t === 'tudo' && m.outra) time = [], molde = '', revejo = false
    if (m.t !== 'equipe') return
    time = m.equipe
    const novo = time.map(x => x.id + x.st).join()
    if (novo === molde) return pinta()
    molde = novo
    desenha()
  })

  return { arruma, resumo, hora, pinta, PENSA, OUTRO }
})()
