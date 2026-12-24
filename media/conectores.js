let vendoCon
let achaCon = ''
let calouCon
let vistoCon
let focaCon

const CONECTORES = '<button class="rodape conecta" data-con="abre" data-k="conectores" title="Programas e sites que o Claude pode usar">Conectores</button>'
const COMO = {
  vendo: ['', 'Conferindo…'], bom: ['bom', 'Funcionando'], entrar: ['alerta', 'Falta entrar', 'Entrar', 'entra'], aprovar: ['alerta', 'Espera seu sim', 'Aprovar', 'claude'], falhou: ['grave', 'Não respondeu', 'Tentar', 'tenta'],
  desligado: ['', 'Desligado neste projeto', 'Ligar', 'claude'], conferir: ['', 'Não conferido', 'Conferir', 'claude'], empresa: ['', 'Bloqueado pela empresa'], novo: ['', 'Sem resposta clara', 'Ver', 'claude'],
}
const EXPLICA = {
  entrar: 'O navegador abre para você entrar na sua conta desse programa.', aprovar: 'Veio com este projeto. O Claude abre em um terminal e pergunta se pode usar.', falhou: 'O endereço pode estar errado ou fora do ar.',
  desligado: 'A tela do Claude abre em um terminal. Escolha este conector e depois “Enable”.', conferir: 'O Claude ainda não confia nesta pasta. Ele abre em um terminal e pergunta.', empresa: 'Quem cuida do Claude na sua empresa bloqueou este.',
  novo: 'O Claude disse algo que o CRAUDE não conhece. Veja na tela dele.',
}
const ANDA = { entra: 'Termine o login no terminal', tenta: 'Conferindo…', sai: 'Saindo da conta…', desliga: 'Desligando…', liga: 'Ligando…', esquece: 'Tirando…', kit: 'Fazendo…' }
const PRIMEIRO = ['entrar', 'aprovar', 'falhou', 'novo', 'conferir', 'vendo', 'bom', 'desligado', 'empresa']
const PRONTOS = [['Notion', 'https://mcp.notion.com/mcp'], ['Sentry', 'https://mcp.sentry.dev/mcp'], ['HubSpot', 'https://mcp.hubspot.com/anthropic'], ['Stripe', 'https://mcp.stripe.com']]
const ERRO = {
  falta: 'O Claude Code não foi achado neste computador.', demorou: 'O Claude demorou demais para responder.', falhou: 'O Claude não mostrou a lista.', estranho: 'O Claude respondeu de um jeito que o CRAUDE não conhece.',
}

const nomeCon = n => n.replace(/^claude\.ai /, '').replace(/^plugin:.*:/, '')
const deCon = c => ({ user: 'seu', local: 'seu, só neste projeto', project: 'do projeto', empresa: 'da empresa', 'claude.ai': 'do claude.ai', plugin: `do plugin ${(/^plugin:([^:]+):/.exec(c.nome) || [])[1] || ''}`.trim() }[c.de] || '')
const bot = (faz, txt, n, cls = 'pronto', mais = '') => `<button class="${cls}" data-con="${faz}"${n == null ? '' : ` data-n="${esc(n)}"`} data-k="con-${faz}-${esc(n ?? '')}"${mais}>${txt}</button>`
const ABRE_CON = '<svg class="abre" viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>'

function linhaCon(chave, nome, [cls, diz, botao], sub, { indo, terminal, dito }, dentro) {
  const aberto = vendoCon === chave
  const lado = indo ? (terminal ? bot('ver-terminal', 'Ver terminal', chave) : '') : botao || ''
  return `<div class="co${aberto ? ' aberto' : ''}"><button class="quemcon ${cls}" data-con="ver" data-n="${esc(chave)}" data-k="con-ver-${esc(chave)}" aria-expanded="${aberto}">${ABRE_CON}<span><b>${esc(nome)}</b><small><em>${esc(indo ? (terminal && indo !== 'entra' ? 'Termine no terminal' : !terminal && indo === 'entra' ? 'Conferindo…' : ANDA[indo] || '') : diz)}</em>${sub ? ` · ${esc(sub)}` : ''}</small></span></button>${lado}${dito && !indo ? `<p class="dito" role="alert">${esc(dito)}</p>` : ''}${aberto ? `<div class="dentro">${dentro()}${terminal ? `<div class="acoes">${bot('para', 'Cancelar', chave)}</div>` : ''}</div>` : ''}</div>`
}
function conector(c) {
  const [cls, diz, txt, faz] = COMO[c.st] || COMO.novo
  const por = c.mexe || faz === 'claude' ? faz : 'claude'
  return linhaCon(c.nome, nomeCon(c.nome), [cls, diz, txt && bot(por, por === faz ? txt : 'Ver', c.nome, c.st === 'entrar' ? 'pronto forte' : 'pronto')], deCon(c), c, () => {
    const acoes = [c.st === 'bom' && c.host && c.mexe && bot('sai', 'Sair da conta', c.nome), c.meu && c.mexe ? bot('desliga', 'Desligar', c.nome) : !['desligado', 'aprovar', 'empresa'].includes(c.st) && bot('claude', 'Desligar na tela do Claude', 'd ' + c.nome)]
    return `<p>${c.host ? `Fala com <b>${esc(c.host)}</b>` : 'Roda neste computador'}</p>${EXPLICA[c.st] ? `<p>${c.st === 'falhou' && !c.host ? 'O programa dele não abriu.' : EXPLICA[c.st]}</p>` : ''}${c.st === 'falhou' && c.porque ? `<p class="cru">O Claude disse: ${esc(c.porque)}</p>` : ''}${!c.meu && c.st === 'bom' ? '<p>Este não é só seu. Na tela do Claude, escolha o conector e depois “Disable”.</p>' : ''}${c.indo ? '' : `<div class="acoes">${acoes.filter(Boolean).join('')}</div>`}`
  })
}
function desligado(c) {
  const chave = c.nome + '\n' + c.de
  return linhaCon(chave, c.nome, ['', 'Desligado', bot('liga', 'Ligar', chave)], deCon(c), c, () => `<p>Fala com <b>${esc(c.host)}</b></p><p>Ao ligar, ele pode pedir seu login de novo.</p><div class="acoes">${bot('esquece', 'Tirar da lista', chave)}</div>`)
}

function kitCon(x) {
  const passos = x.passos || [], conta = passos.filter(p => !p.opcional), feitos = conta.filter(p => p.feito).length, tudo = feitos === conta.length
  return linhaCon('\n' + x.id, x.nome, [tudo ? 'bom' : '', tudo ? 'Pronto para usar' : `${feitos} de ${conta.length} prontos`, ''], '', x, () => `<p>${esc(x.diz)}</p>${x.aviso ? `<p class="avisa">${esc(x.aviso)}</p>` : ''}<ol>${passos.map((p, i) => `<li class="${p.feito ? 'feito' : ''}"><i aria-hidden="true">${p.feito ? '✓' : i + 1}</i><span><b>${esc(p.nome)}${p.feito ? '<span class="so-leitor"> (pronto)</span>' : ''}</b><small>${esc(p.diz)}</small></span>${p.faz && !x.indo ? `<button class="pronto" data-con="kit" data-id="${esc(x.id)}" data-passo="${esc(p.id)}" data-k="con-kit-${esc(x.id)}-${esc(p.id)}">${esc(p.faz)}</button>` : ''}</li>`).join('')}</ol>`)
}

function listaCon(con) {
  const { lista, erro, lendo, sobra, kits } = con
  const q = limpo(achaCon), serve = c => limpo(c.nome).includes(q), muitos = lista && lista.length > 7
  const ordem = c => (lendo && lista.some(x => x.st === 'vendo') ? 0 : PRIMEIRO.indexOf(c.st in COMO ? c.st : 'novo'))
  const l = (lista || []).filter(c => !muitos || serve(c)).sort((a, b) => ordem(a) - ordem(b) || nomeCon(a.nome).localeCompare(nomeCon(b.nome), 'pt-BR'))
  const conta = Object.values(((ultimo || {}).estado || {}).contas || {}).length > 1 && ultimo.estado.contas[(ultimo.estado.mapa || {})[con.cfg]]
  const topo = `<h2><span role="status"><b>Conectores</b>${lendo ? ' Conferindo…' : ''}</span>${conta ? placa(conta) : ''}${lendo ? '' : bot('lista', '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.5v3h-3"/></svg>', null, 'lapis', ' title="Conferir de novo" aria-label="Conferir de novo"')}${bot('fecha', 'Voltar')}</h2>`
  const falha = erro ? `<div class="avisa" role="alert"><p>${ERRO[erro] || ERRO.falhou}${lista ? ' Esta lista é de antes.' : ''}</p><div class="acoes">${bot('lista', 'Tentar de novo', 'erro')}${erro === 'falta' ? '' : bot('claude', 'Ver na tela do Claude', 'erro')}</div></div>` : ''
  const resto = !erro && sobra ? `<div class="avisa"><p>${sobra === 1 ? 'Uma linha da resposta não foi entendida.' : `${sobra} linhas da resposta não foram entendidas.`}</p><div class="acoes">${bot('claude', 'Ver na tela do Claude', 'resto')}</div></div>` : ''
  const corpo = !lista ? (erro ? '' : '<div class="osso"></div>'.repeat(3))
    : l.length ? l.map(conector).join('') : muitos ? '<p class="fraco">Nenhum conector com esse nome.</p>' : erro ? '' : '<p class="fraco">Nenhum conector ainda. Com eles, o Claude lê e mexe em outros programas por você, como o Notion.</p>'
  const off = lista && con.desligados.length ? `<h3>Desligados</h3>${con.desligados.map(desligado).join('')}` : ''
  const dosKits = kits && (kits.lista.length || kits.erro) ? `<h3>Kits</h3>${kits.erro ? `<div class="avisa" role="alert"><p>Não deu para ver os kits.</p><div class="acoes">${bot('kits', 'Tentar de novo', 'kits')}</div></div>` : ''}${kits.lista.map(kitCon).join('')}` : ''
  return `${topo}${bot('novo', MAIS + 'Adicionar conector', null, 'nova')}${muitos ? `<input class="campo" data-campo="acha" data-k="con-acha" placeholder="Nome do conector" aria-label="Achar um conector pelo nome" spellcheck="false" value="${esc(achaCon)}">` : ''}<div class="rolo" data-k="conectores">${falha}${corpo}${resto}${off}${dosKits}</div>${l.length || off ? '<p class="fraco pe">O que mudar aqui vale nas próximas conversas.</p>' : ''}`
}

function siteDe(url) {
  try {
    return new URL(/^[\w-]+(\.[\w-]+)+([/:]|$)/.test(url.trim()) ? 'https://' + url.trim() : url.trim()).host
  } catch {
    return ''
  }
}
function nomeDoSite(host) {
  const l = host.replace(/:\d+$/, '').split('.')
  if (l.length < 2 || /^\d+$/.test(l.at(-1))) return l.length < 2 ? l[0] : 'local'
  return (/^(com?|net|org|gov|edu)$/.test(l.at(-2)) && l.length > 2 ? l.at(-3) : l.at(-2)).replace(/[^A-Za-z0-9_-]/g, '')
}
const nomeNovo = () => rascunho.nome ?? nomeDoSite(siteDe(rascunho.url || ''))
function formaCon({ novo, pasta }) {
  const r = rascunho, e = novo.erro && novo.erro.n !== calouCon ? novo.erro : {}, site = siteDe(r.url || '')
  const mais = r.mais || e.campo === 'cliente' || e.campo === 'porta'
  const campo = (id, rot, valor, ex, extra = '') => `<label class="rotulado"><span>${rot}</span><input class="campo" data-campo="${id}" data-k="con-${id}" value="${esc(valor)}" placeholder="${ex}" spellcheck="false" autocomplete="off"${extra}${e.campo === id ? ` aria-invalid="true" aria-describedby="con-erro"` : ''}></label>${e.campo === id ? `<p class="dito" id="con-erro" role="alert">${esc(e.txt)}</p>` : ''}`
  const chave = (id, txt) => `<button class="peca" role="switch" aria-checked="${!!r[id]}" data-con="muda" data-n="${id}" data-k="con-${id}"><span>${txt}</span><i></i></button>`
  return `<h2><span><b>Adicionar conector</b></span>${bot('desiste', 'Voltar')}</h2><div class="rolo forma" data-k="con-forma">
${campo('url', 'Endereço do conector', r.url || '', 'https://mcp.exemplo.com/mcp', ' inputmode="url"')}
<div class="prontos">${PRONTOS.map(([n], i) => bot('exemplo', n, i)).join('')}${bot('diretorio', 'Ver mais', null, 'liga', ' title="Abre a lista de conectores da Anthropic no navegador"')}</div>
${campo('nome', 'Nome', nomeNovo(), 'notion')}
${chave('so', `Usar só neste projeto (${esc(pasta)})`)}
${bot('mais', `${ABRE_CON}<span>Mais opções</span>`, null, 'soma1' + (mais ? ' aberto' : ''), ` aria-expanded="${!!mais}"`)}
${mais ? `<div class="dentro"><p>Só se o site do conector pedir um cadastro antes.</p>${campo('cliente', 'Código do cliente (Client ID)', r.cliente || '', 'opcional')}${chave('segredo', 'Tem também uma senha (Client Secret)')}${r.segredo ? '<p>O Claude pede essa senha em um terminal. O CRAUDE não vê.</p>' : ''}${campo('porta', 'Porta de volta', r.porta || '', 'opcional', ' inputmode="numeric"')}</div>` : ''}
</div><p class="vai">O que o Claude mandar a este conector vai para ${site ? `<b>${esc(site)}</b>` : 'o site dele'}. Adicione só se você confia.</p>${e.txt && !e.campo ? `<p class="dito" role="alert">${esc(e.txt)}</p>` : ''}
${novo.indo ? `<div class="espera" role="status"><span>${novo.terminal ? 'Escreva a senha no terminal.' : 'Adicionando…'}</span>${novo.terminal ? bot('mostraNovo', 'Ver terminal') : ''}</div>` : bot('poe', 'Adicionar', null, 'nova forte')}`
}

let formaEra
function telaConectores() {
  const con = eu.conectores
  if (!con.novo) rascunho = {}
  if (!!con.novo !== formaEra) formaEra = !!con.novo, vendoCon = undefined
  return `<section class="con">${con.novo ? formaCon(con) : listaCon(con)}</section>`
}

const manda = m => vs.postMessage({ tipo: 'conectores', ...m })
raiz.addEventListener('click', ev => {
  const b = ev.target.closest('[data-con]')
  if (!b) return
  const { con: faz, n: nome } = b.dataset
  apertado = false
  if (faz === 'ver') return (vendoCon = vendoCon === nome ? undefined : nome), desenha()
  if (faz === 'mais') return (rascunho = { ...rascunho, mais: !rascunho.mais }), desenha()
  if (faz === 'muda') return (rascunho = { ...rascunho, [nome]: !rascunho[nome] }), desenha()
  if (faz === 'exemplo') return (calouCon = ((eu.conectores.novo || {}).erro || {}).n), (rascunho = { ...rascunho, url: PRONTOS[nome][1], nome: undefined }), desenha()
  if (faz === 'poe') return (focaCon = 'con-novo-'), manda({ faz, url: rascunho.url, nome: nomeNovo().trim(), so: !!rascunho.so, ...(rascunho.mais ? { cliente: (rascunho.cliente || '').trim(), porta: (rascunho.porta || '').trim(), segredo: !!rascunho.segredo } : {}) })
  if (faz === 'entra') vendoCon = nome
  focaCon = { abre: 'con-fecha-', fecha: 'conectores', novo: 'con-url', desiste: 'con-novo-' }[faz]
  if (faz === 'ver-terminal') {
    const c = (eu.conectores.lista || []).find(x => x.nome === nome)
    return c ? manda({ faz: c.indo, nome }) : manda({ faz: 'kit', id: nome.slice(1) })
  }
  manda({ faz, nome, id: b.dataset.id, passo: b.dataset.passo })
})
raiz.addEventListener('input', ev => {
  const { campo } = ev.target.dataset
  if (!campo) return
  const { erro } = (eu.conectores || {}).novo || {}
  if (erro && (!erro.campo || erro.campo === campo)) calouCon = erro.n
  if (campo === 'acha') achaCon = ev.target.value
  else rascunho = { ...rascunho, [campo]: ev.target.value }
  if (!ev.isComposing) desenha()
})
addEventListener('keydown', ev => {
  const con = eu.conectores
  if (!con || ev.isComposing) return
  if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.campo && con.novo && !con.novo.indo) ev.preventDefault(), raiz.querySelector('[data-con="poe"]').click()
  if (ev.key === 'Escape') (raiz.querySelector('[data-con="desiste"]') || raiz.querySelector('.co.aberto > .quemcon') || raiz.querySelector('[data-con="fecha"]') || raiz).click()
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'f' && raiz.querySelector('[data-campo="acha"]')) ev.preventDefault(), raiz.querySelector('[data-campo="acha"]').focus()
})
addEventListener('message', () => {
  const { novo } = eu.conectores || {}
  if (novo && novo.erro && novo.erro.n !== vistoCon) (vistoCon = novo.erro.n), (focaCon = 'con-' + (novo.erro.campo || 'poe-'))
  const el = focaCon && raiz.querySelector(`[data-k="${CSS.escape(focaCon)}"]`)
  if (el) (focaCon = undefined), el.focus({ preventScroll: true })
})
