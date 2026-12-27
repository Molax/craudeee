;(() => {
  const LOTE = 50
  const folha = Object.assign(document.createElement('div'), { id: 'retoma', className: 'folha', hidden: true })
  folha.innerHTML = '<div><label for="rt-q">Conversas de antes</label><button type="button" id="rt-so" aria-pressed="false">Só desta pasta</button></div><div id="rt-b"><input id="rt-q" placeholder="Nome, projeto ou conta" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="rt-l"><button type="button" id="rt-mais" data-rt="opcoes" aria-expanded="false" aria-controls="rt-op">Mais opções</button><div id="rt-op" class="folha" role="group" aria-label="Mais opções" hidden></div></div><div id="rt-l" role="listbox" aria-label="Conversas de antes"></div><p role="status"></p>'
  $('menu').after(folha)
  const q = $('rt-q'), so = $('rt-so'), caixa = $('rt-l'), op = $('rt-op'), nota = folha.lastElementChild
  let n = 0
  let ate = LOTE
  let sel = 0
  let dados = null
  let quais = {}
  let contas = []

  const pede = mais => vs.postMessage({ tipo: 'digita', de: 'retoma', n: ++n, q: q.value, so: so.getAttribute('aria-pressed') === 'true', ate, ...quais, ...mais })
  const deNovo = () => { sel = 0; ate = LOTE; caixa.scrollTop = 0; pede() }

  const dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  function quando(t) {
    const d = new Date(t * 1000), faz = Math.round((dia(new Date()) - dia(d)) / 864e5), [qual, hm] = hora(t).split(' ')
    if (faz < 2) return [faz < 1 ? 'Hoje' : 'Ontem', hm]
    if (faz < 7) return ['Nos últimos 7 dias', `${qual} ${hm}`]
    return ['Antes', d.toLocaleDateString('pt-BR', d.getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'short' } : { day: '2-digit', month: '2-digit', year: 'numeric' }).replace('.', '')]
  }
  function linha1(x, i) {
    const de = x.foi ? (x.pasta ? `a pasta ${x.pasta} não existe mais` : 'não achei a pasta dela') : [x.pasta, x.onde].filter(Boolean).join(' · ')
    return `<button type="button" role="option" tabindex="-1" id="rt${i}" data-rt="${i}"${x.foi ? ' aria-disabled="true"' : ''} title="${esc([x.nome, x.outro && 'No Claude Code: ' + x.outro, x.dica].filter(Boolean).join('\n'))}"><span>${esc(x.nome)}</span><em>${x.aberta ? 'aberta' : quando(x.t)[1]}</em><small>${x.cor ? `<i style="--k:${esc(x.cor)}">${esc(x.letra)}</i>${esc(x.conta)} · ` : ''}${esc(de)}</small></button>`
  }
  function vazia() {
    if (!dados) return '<p>Buscando as conversas…</p>'
    if (dados.erro) return '<p>Não deu para ler as conversas deste computador.</p><button type="button" data-rt="denovo">Tentar de novo</button>'
    if (dados.lendo) return '<p>Procurando…</p>'
    const filtro = so.getAttribute('aria-pressed') === 'true', busca = q.value.trim()
    if (quais.conta || quais.vivas) return `<p>Nenhuma conversa${busca ? ` com “${esc(busca)}”` : ''} com as opções que você ligou.</p><button type="button" data-rt="limpa">Desligar as opções</button>`
    return `<p>${busca ? `Nenhuma conversa com “${esc(busca)}”${filtro ? ' nesta pasta' : ''}.` : filtro ? 'Nenhuma conversa de antes nesta pasta.' : 'Nenhuma conversa de antes neste computador.'}</p>${filtro ? '<button type="button" data-rt="todas">Procurar em todas as pastas</button>' : ''}`
  }
  function pintaOpcoes() {
    const liga = (k, v, nome, sobre) => `<button type="button" role="switch" aria-checked="${quais[k] === v}" data-rt="liga" data-k="${k}" data-v="${esc(v === true ? '' : v)}"><span>${esc(nome)}</span><em>${quais[k] === v ? 'ligado' : ''}</em>${sobre ? `<small>${sobre}</small>` : ''}</button>`
    const quantas = Object.values(quais).filter(Boolean).length, foi = guarda.retomou
    $('rt-mais').textContent = `Mais opções${quantas ? ` (${quantas})` : ''}`
    $('rt-mais').classList.toggle('tem', quantas > 0)
    $('rt-mais').setAttribute('aria-expanded', !op.hidden)
    const h = (foi && foi !== q.value.trim() ? `<button type="button" data-rt="denovoq"><span>Buscar “${esc(foi)}” de novo</span></button>` : '')
      + liga('vivas', true, 'Esconder as que não abrem mais', 'A pasta delas não existe mais.') + liga('antigas', true, 'Mais antigas primeiro')
      + (contas.length > 1 ? '<h2>Só da conta</h2>' + contas.map(c => liga('conta', c.id, c.nome)).join('') : '')
    if (op.dataset.tem === h) return
    const i = [...op.children].indexOf(document.activeElement)
    op.innerHTML = h
    op.dataset.tem = h
    if (i >= 0) op.children[i].focus()
  }
  function mostraOpcoes(sim) {
    op.hidden = !sim
    pintaOpcoes()
  }
  function marca(anda) {
    for (const b of caixa.querySelectorAll('[role=option]')) b.setAttribute('aria-selected', b.id === 'rt' + sel)
    const b = $('rt' + sel)
    if (!b) return q.removeAttribute('aria-activedescendant')
    q.setAttribute('aria-activedescendant', b.id)
    if (!anda) return
    b.scrollIntoView({ block: 'nearest' })
    if (!sel) caixa.scrollTop = 0
  }
  function pinta() {
    const l = (dados && dados.lista) || []
    let titulo = ''
    const h = l.map((x, i) => { const t = quando(x.t)[0], novo = t !== titulo; titulo = t; return (novo ? `<h2 role="presentation">${t}</h2>` : '') + linha1(x, i) }).join('')
      + (l.length ? (dados.mais ? '<button type="button" data-rt="mais">Mostrar mais</button>' : '') : vazia())
    if (caixa.dataset.tem === h) return
    const y = caixa.scrollTop
    caixa.innerHTML = h
    caixa.dataset.tem = h
    sel = Math.max(0, Math.min(sel, l.length - 1))
    marca()
    caixa.scrollTop = y
  }
  const deQuem = l => (l.length === 1 && l[0] !== 'Sua conta' ? ` da conta ${l[0]}` : l.length > 1 ? ` das contas ${l.join(', ')}` : '')
  function diz() {
    const d = dados || {}, falhou = d.falhou || []
    nota.textContent = d.lendo && d.lista.length ? `Procurando nas mais ${quais.antigas ? 'novas' : 'antigas'}…` : [falhou.length && `Não consegui ler todas as conversas${deQuem(falhou)}.`, d.ruins && (d.ruins > 1 ? `${d.ruins} conversas não abriram.` : '1 conversa não abriu.')].filter(Boolean).join(' ')
  }

  function fecha(volta) {
    if (folha.hidden) return
    if (q.value.trim()) salva({ retomou: q.value.trim() })
    folha.hidden = op.hidden = true
    caixa.textContent = nota.textContent = ''
    delete caixa.dataset.tem
    dados = null
    n++
    if (volta) $('txt').focus()
  }
  function abre(x) {
    if (!x || x.foi || dados.n !== n) return
    vs.postMessage({ tipo: 'digita', de: 'retoma', faz: 'abre', sid: x.sid, cfg: x.cfg })
    fecha(true)
  }
  const larga = volta => { if (!folha.hidden) vs.postMessage({ tipo: 'digita', de: 'retoma', faz: 'fecha' }), fecha(volta) }

  addEventListener('message', ({ data: m }) => {
    if (m.t !== 'retoma') return
    if (m.abre !== undefined) {
      abreMenu(null)
      folha.hidden = false
      q.value = m.abre
      so.setAttribute('aria-pressed', false)
      dados = null
      sel = 0
      ate = LOTE
      quais = {}
      contas = []
      pinta(), diz(), mostraOpcoes(false)
      pede({ novo: true })
      return q.focus()
    }
    if (m.n !== n || folha.hidden) return
    dados = m
    contas = m.contas || contas
    pinta(), diz(), pintaOpcoes()
  })
  q.addEventListener('input', deNovo)
  q.addEventListener('focus', () => mostraOpcoes(false))
  q.addEventListener('keydown', e => {
    if (e.isComposing) return
    const l = (dados && dados.lista) || [], d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (e.key === 'Enter') e.preventDefault(), abre(l[sel])
    else if (d && l.length) e.preventDefault(), (sel = (sel + d + l.length) % l.length), marca(true)
  })
  folha.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopPropagation(), op.hidden ? larga(true) : (mostraOpcoes(false), q.focus()) })
  folha.addEventListener('click', e => {
    const b = e.target.closest('button')
    if (!b) return void (op.contains(e.target) || mostraOpcoes(false))
    if (b.dataset.rt === 'opcoes') return mostraOpcoes(op.hidden)
    if (b.dataset.rt === 'liga') {
      const { k, v } = b.dataset, novo = v || true
      quais = { ...quais, [k]: quais[k] === novo ? undefined : novo }
      return deNovo(), pintaOpcoes()
    }
    if (b.dataset.rt === 'denovoq') (q.value = guarda.retomou), deNovo()
    else if (b.dataset.rt === 'limpa') (quais = {}), deNovo()
    else if (b === so) so.setAttribute('aria-pressed', so.getAttribute('aria-pressed') !== 'true'), deNovo()
    else if (b.dataset.rt === 'todas') so.setAttribute('aria-pressed', false), deNovo()
    else if (b.dataset.rt === 'denovo') (dados = null), pinta(), diz(), pede({ novo: true })
    else if (b.dataset.rt === 'mais') (ate += LOTE), pede()
    else return abre(dados.lista[b.dataset.rt])
    mostraOpcoes(false)
    q.focus()
  })
  document.addEventListener('click', e => { if (!folha.contains(e.target)) larga() }, true)
})()
