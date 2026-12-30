const vs = acquireVsCodeApi()
const raiz = document.getElementById('p')
const COMPLETA = 'completa' in (document.body.dataset || {})
const APP = document.body.classList.contains('app')
let ultimo = null
let apertado = false
let vendoUltimas = false
let arrumando = false
let busca = null
let eu = {}
let rascunho = {}
let gosto = {}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')
const k = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)))
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
function hora(t) {
  const d = new Date((t + 30) * 1000)
  const hm = String(d.getHours()).padStart(2, '0') + 'h' + (d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : '')
  return (new Date().toDateString() === d.toDateString() ? 'hoje ' : DIAS[d.getDay()] + ' ') + hm
}
function dur(s) {
  if (s < 60) return 'agora'
  if (s < 3600) return Math.round(s / 60) + ' min'
  if (s < 86400) return Math.round(s / 3600) + ' h'
  return Math.round(s / 86400) + ' d'
}
const por = v => (v > 0 && v < 1 ? v.toFixed(1).replace('.', ',') : Math.round(v)) + '%'
const n1 = (n, s) => (n === 1 ? s : s + 's')
const nivel = (v, a, g) => (v >= g ? 'grave' : v >= a ? 'alerta' : 'bom')

const ROBO = `<svg class="robo" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1v2.5M1 8v3M15 8v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><rect x="2.8" y="3.8" width="10.4" height="10" rx="2.6" fill="currentColor"/><circle cx="6" cy="8" r="1.3" class="olho"/><circle cx="10" cy="8" r="1.3" class="olho"/><path d="M6 11.3h4" class="boca"/></svg>`
const BALAO = '<svg class="robo" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h9A1.5 1.5 0 0 1 14 4v6a1.5 1.5 0 0 1-1.5 1.5H8L4.8 14v-2.5H3.5A1.5 1.5 0 0 1 2 10V4a1.5 1.5 0 0 1 1.5-1.5z" fill="currentColor"/></svg>'
const agentes = n => `<span class="ag">${ROBO}${n}<span> ${n1(n, 'ajudante')}</span></span>`
const falas = n => `<span class="ag cv">${BALAO}${n}<span> ${n1(n, 'conversa')}</span></span>`

function ritmo(todas, agora) {
  const l = todas.filter(o => o.soma && o.limite && !parada(o) && o.limite.zera)
  const cabe = l.reduce((t, o) => t + (100 - Math.min(100, o.limite.pct)) / Math.max(0.25, (o.limite.zera - agora) / 3600), 0)
  return cabe ? Math.round((l.reduce((t, o) => t + o.previsao.agora.ph, 0) / cabe) * 10) / 10 : null
}

function veredito(c, r, geral) {
  const l = c.limite
  const varias = geral.l.length > 1
  const na = varias ? c.nome + ' ' : ''
  if (c.saldo && c.saldo.fim) return ['grave', `${na}${c.saldo.fim}`, 'veja nos três pontos dela']
  if (l && l.pct >= 100) return ['grave', 'Limite cheio', `${na}volta ${hora(l.zera)}`]
  if (l && l.fora) return ['alerta', 'Conta bloqueada', 'confira o plano e o e-mail dela']
  if (c.cinco && c.cinco.pct >= 100) return ['grave', 'Limite de 5 horas cheio', `${na}volta ${hora(c.cinco.zera)}`]
  const passo = r == null || some('ritmo') ? '' : `Ritmo ${r.toFixed(1).replace('.', ',')}x`
  if (l && c.previsao.agora.acaba) return [r >= 1.1 ? nivel(r, 1.1, 1.4) : 'alerta', passo || 'Acaba antes de zerar', `${na}acaba ${hora(c.previsao.agora.acaba)}`]
  if (r >= 1.1) return [nivel(r, 1.1, 1.4), passo || 'Acaba antes de zerar', COMPLETA && !some('todas') && somam(geral.l).length > 1 ? '' : 'nesse ritmo acaba antes de zerar']
  if (!geral.min && !geral.sem_registro && !geral.vps && !geral.agentes.some(a => a.roda)) return ['', 'Nada rodando', '']
  if (c.semLimite) return ['bom', 'Tudo normal', c.saldo ? `saldo de ${c.saldo.diz}` : c.chave ? 'pago por uso' : 'sem limite da semana']
  if (!l && c.desligado) return ['', 'Limite não lido', 'a leitura está desligada nas configurações']
  if (!l) return ['', 'Limite não informado', 'o Claude ainda não disse quanto resta']
  return ['bom', passo || 'Tudo normal', 'dura até zerar']
}

const MAIS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>'
const PONTOS = '<i class="mais"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h.01M8 8h.01M12.5 8h.01"/></svg></i>'

const PECAS = [['ritmo', 'Ritmo do gasto'], ['gasto', 'Gasto por minuto'], ...(COMPLETA ? [['todas', 'Todas as contas juntas']] : []),['contas', 'Limite de cada conta'], ['emails', 'E-mail das contas'], ['agentes', 'Ajudantes de cada conversa'], ['aviso', 'Aviso de que Ultracode e Máximo gastam mais']]
const some = p => (gosto.some || []).includes(p)
const icone = (k, diz, d, liga, txt = '') => `<button class="lapis" data-${k} data-k="${k}" title="${diz}${liga ? ' (ligado)' : ''}" aria-label="${diz}"${liga == null ? '' : ` aria-pressed="${liga}"`}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>${txt}</button>`
const vez = (a, b) => {
  const p = o => { const i = (gosto.ordem || []).indexOf(o.id); return i < 0 ? 99 : i }
  return p(a) - p(b) || (COMPLETA ? vence(a) - vence(b) : a.nome.localeCompare(b.nome))
}
const semEntrar = o => /^está/.test((eu.login || {})[o.id])
const parada = o => semEntrar(o) || !!(o.limite && o.limite.fora)
const vence = o => (parada(o) ? 3e12 : !o.limite ? 2e12 : o.limite.zera || 1e12)

const DE = COMPLETA ? JSON.parse(document.body.dataset.completa || '{}') : {}
const placa = (o, de) => (o && o.cor ? `<i class="selo" style="--k:${o.cor}">${(de && DE[de]) || ''}${esc(o.nome)}</i>` : '')
const PLANO = p => 'ChatGPT' + (!p ? '' : p === 'free' ? ' grátis' : p === 'go' ? ' Go' : p === 'plus' ? ' Plus' : /^pro/.test(p) ? ' Pro' : p === 'team' || /business/.test(p) ? ' Business' : /^ent|^hc/.test(p) ? ' Enterprise' : /^edu/.test(p) ? ' Edu' : '')
const OUTROS = [
  {
    id: 'gemini', nome: 'Gemini', cor: '#4a6484', sai: 'Sai do painel, e as próximas conversas não usam mais o Gemini', sub: () => 'Áudio, vídeo e imagem',
    parado: g => (g.porque === 'fora' ? ['entre no Antigravity', 'Clique para entrar com sua conta do Google, pelo navegador'] : g.porque === 'quebrado' ? ['o Antigravity não abre', 'Está instalado, mas não roda neste computador. Clique para instalar de novo'] : ['atualize o Antigravity', 'Clique para atualizar']),
    dica: g => `Antigravity, do Google: usou ${por(g.pct)} da semana. ${pausada('gemini') ? 'A ajuda está pausada.' : `O Claude passa para ele áudio, vídeo e criação de imagem, até ${trava('gemini')}% de uso.`}`,
  },
  {
    id: 'codex', nome: 'Codex', cor: 'color-mix(in srgb, var(--texto) 30%, #33363a)', sai: 'Sai do painel, e as próximas conversas não usam mais o Codex', sub: g => (g.plano && g.plano !== 'free' && !g.win && !g.porque ? 'Código e imagem' : PLANO(g.plano)),
    parado: g => (g.porque === 'fora' ? ['entre no Codex', 'Clique para entrar com sua conta do ChatGPT, pelo navegador'] : g.porque === 'quebrado' ? ['o Codex não abre', 'Está instalado, mas não roda neste computador. Clique para instalar de novo'] : ['atualize o Codex', 'Clique para atualizar']),
    dica: (g, agora) => `Codex, da OpenAI${g.plano ? `, ${PLANO(g.plano)}` : ''}: usou ${por(g.pct)} ${g.mins === 10080 ? 'da semana' : g.mins === 300 ? 'do limite de 5 horas' : g.mins ? `do limite de ${Math.round(g.mins / 1440)} dias` : 'do limite'}.${g.cinco ? ` Limite de 5 horas: ${por(g.cinco.pct)}, zera ${hora(g.cinco.zera)}.` : ''}${agora - g.lido > 540 ? ` Lido há ${dur(agora - g.lido)}.` : ''}${g.plano && g.plano !== 'free' && !g.win ? pausada('codex') ? ' A ajuda está pausada.' : ` O Claude passa para ele imagens (até ${trava('codex')}% de uso), as buscas no código e a conferência de código de login, pagamento e dados (até ${Math.min(70, trava('codex'))}%).` : ''}`,
  },
]
const [GEMINI, CODEX] = OUTROS
const pausada = id => (gosto.pausa || []).includes(id)
const trava = id => (gosto.trava || {})[id] || 90
const ajuda = (id, g) => !g.velha && (id === 'gemini' || !!(g.plano && g.plano !== 'free' && !g.win))
const naLateral = () => OUTROS.filter(o => eu[o.id] && !eu[o.id].fora)
const tirar = (o, k) => `<button data-tira="${esc(o.id)}" data-k="${esc(k)}" title="${o.sai || 'Sai do painel e das conversas novas. Continua com login, e nada é apagado'}. Para voltar, abra o lápis do painel" aria-label="Tirar ${esc(o.nome)} do painel">Tirar</button>`

const CURTO_S = 20 * 3600
const quando = (t, agora) => (t - agora < CURTO_S ? 'em ' + (t - agora < 3600 ? Math.max(1, Math.round((t - agora) / 60)) + '\u00a0min' : Math.round((t - agora) / 3600) + '\u00a0h') : hora(t).replace(/^(\D+\d+h)\d+$/, '$1'))

function dizer(o, so, agora) {
  const q = o.limite
  const fim = (o.previsao && o.previsao.agora.acaba) || 0
  if (semEntrar(o)) return ['', 'sem login']
  if (o.saldo) return [o.saldo.nivel || (o.saldo.fim && 'grave') || '', o.saldo.curto || `saldo<em>, ${o.saldo.gasto}</em>`]
  if (o.semLimite) return ['', o.chave ? 'pago por uso' : 'sem limite da semana']
  if (!q) return ['', o.desligado ? 'leitura desligada' : 'limite não informado']
  if (q.fora) return ['', 'bloqueada, confira o plano']
  if (q.pct >= 100) return ['grave', `cheia, volta ${quando(q.zera, agora)}`]
  if (o.cinco && o.cinco.pct >= 100) return ['grave', `5 horas cheias, volta ${quando(o.cinco.zera, agora)}`]
  if (fim) return ['alerta', `acaba ${quando(fim, agora)}<em>, zera ${quando(q.zera, agora)}</em>`]
  if (o.id === eu.primeira && !so) return ['usa', `use primeiro<em>, zera ${quando(q.zera, agora)}</em>`]
  return ['', q.zera ? `zera ${quando(q.zera, agora)}` : '']
}
const DIA_S = 86400
function aperto(o, agora) {
  const q = o.limite
  if (q.pct >= 100) return 'grave'
  return (o.previsao && o.previsao.agora.acaba) || (q.pct >= 90 && q.zera - agora > DIA_S) ? 'alerta' : 'bom'
}
const barra5 = (c, agora) => `<span class="cinco"><span class="rot">5 horas</span><span class="meio"><span class="diz${c.pct >= 100 ? ' grave">cheia, volta' : '">zera'} ${quando(c.zera, agora)}</span><i class="regua" style="--p:${Math.min(100, c.pct)}%;--v:0%"></i></span><b class="num ${nivel(c.pct, 75, 90)}">${por(c.pct)}</b></span>`
function outro(o, agora) {
  const g = eu[o.id]
  if (!g || g.fora || some('contas')) return ''
  const parado = g.velha && o.parado(g)
  const c5 = g.cinco && g.pct < 100 ? g.cinco.pct : 0
  const zera = g.zera ? `zera ${quando(g.zera, agora)}` : ''
  const parou = !parado && ajuda(o.id, g) && (pausada(o.id) ? 'ajuda pausada' : trava(o.id) < 90 && g.pct >= trava(o.id) ? `parou nos ${trava(o.id)}%` : '')
  const diz = parado ? parado[0] : parou || (g.pct >= 100 && g.zera ? `cheia, volta ${quando(g.zera, agora)}` : c5 >= 100 ? `5 horas cheias, volta ${quando(g.cinco.zera, agora)}` : c5 >= 75 ? `5 horas: ${por(c5)}` : g.mins === 300 && zera ? `5 horas, ${zera}` : zera)
  return `<button class="conta" title="${esc(parado ? parado[1] : o.dica(g, agora))}" ${botao(o.id, 'o')}>${placa(o, o.id)}<span class="meio">${diz ? `<span class="diz ${g.pct >= 100 ? 'grave' : c5 >= 75 ? nivel(c5, 75, 90) : ''}">${diz}</span>` : ''}${g.velha ? '' : `<i class="regua" style="--p:${Math.min(100, g.pct)}%;--v:0%"></i>`}</span>${g.velha ? '' : `<b class="num ${nivel(g.pct, 90, 100)}">${por(g.pct)}</b>`}${PONTOS}</button>`
}
function linha(o, so, agora) {
  if (so && some('contas')) return ''
  const mini = gosto.compacto
  const q = !parada(o) && !some('contas') && o.limite
  const cinco = so && !mini && q && o.cinco
  const [cls, diz] = dizer(cinco ? { ...o, cinco: null } : o, so, agora)
  const barrada = cls === 'grave' || parada(o)
  const vivo = !so && o.serie[o.serie.length - 1]
  const vai = q && q.zera && o.previsao ? Math.min(100, q.pct + o.previsao.agora.ph * Math.max(0, (q.zera - agora) / 3600)) : 0
  const dica = `Opções da ${o.nome}. ${vivo ? `Gasta ${k(vivo)} por minuto. ` : ''}${o.saldo && o.saldo.dica ? `${o.saldo.dica}. ${o.saldo.gasto[0].toUpperCase() + o.saldo.gasto.slice(1)}` : email(o) || o.nome}${q ? `: usou ${por(q.pct)} da semana${q.zera ? ', zera ' + hora(q.zera) : ''}${q.idade_min > 9 ? `. Lido há ${dur(q.idade_min * 60)}` : ''}. A parte clara da barra é até onde vai nesse ritmo${o.id === eu.primeira && !so ? `. Sobram ${por(100 - q.pct)}, que se perdem quando zerar` : ''}${o.cinco ? `. Limite de 5 horas: ${por(o.cinco.pct)}, zera ${hora(o.cinco.zera)}` : ''}` : ''}.`
  const c5 = q && o.cinco && !barrada ? o.cinco.pct : 0
  const [cor, txt] = barrada || (cls === 'alerta' && c5 < 90) ? [cls, diz]
    : c5 >= 75 && !cinco ? [nivel(c5, 75, 90), `5 horas: ${por(c5)}${mini ? '' : `<em>, zera ${quando(o.cinco.zera, agora)}</em>`}`] : [cls, some('contas') || (mini && q) ? '' : diz]
  const eMail = so || mini || some('emails') || !email(o) ? '' : `<span class="mail">${esc(email(o))}</span>`
  const miolo = `${placa(so ? { ...o, cor: o.tom || o.cor } : o, o.chave ? '' : 'claude')}<span class="meio">${txt ? `<span class="diz ${cor}">${txt}</span>` : ''}${q ? `<i class="regua" style="--p:${Math.min(100, q.pct)}%;--v:${Math.round(vai)}%"></i>` : ''}</span>${q ? `<b class="num ${aperto(o, agora)}">${por(q.pct)}</b>` : o.saldo && o.saldo.diz && !some('contas') ? `<b class="num saldo ${o.saldo.nivel}">${o.saldo.diz}</b>` : ''}${PONTOS}${cinco ? barra5(cinco, agora) : ''}${eMail}`
  return `<button class="conta" title="${esc(dica)}" ${botao(o.id)}>${miolo}</button>`
}
let aberta
const botao = (id, k = 'c') => `data-opcoes="${esc(id)}" data-k="${k}${esc(id)}" aria-haspopup="menu" aria-expanded="${aberta === id}"`
const opcao = (dados, nome, diz) => `<button role="menuitem" ${dados} data-k="op${dados.split('=')[0]}"><b>${nome}</b>${diz ? `<small>${diz}</small>` : ''}</button>`
function opcoesDe(id) {
  const o = OUTROS.find(x => x.id === id), g = o && eu[id]
  if (o) {
    if (!g || g.fora) return ''
    const pede = g.velha && ({ fora: 'Entrar com sua conta', quebrado: 'Instalar de novo' }[g.porque] || 'Atualizar')
    return `<p>${placa(o, id)}<span>${esc(o.sub(g))}</span></p>${pede ? opcao(`data-assina="${id}"`, pede) : opcao(`data-nova data-conta="${id}"`, `Nova conversa no ${o.nome}`, 'Abre na tela dele')}${!ajuda(id, g) ? '' : `<button role="menuitemcheckbox" aria-checked="${!pausada(id)}" class="peca" data-pausa="${id}" data-k="oppausa"><span><b>Ajudar o Claude</b><small>${pausada(id) ? 'Pausado: a cota não é gasta' : 'Desligue para guardar a cota'}</small></span><i></i></button>
<div class="ate" role="group" aria-label="Usar só até"${pausada(id) ? ' inert' : ''}><b>Usar só até</b><span>${[25, 50, 75, 90].map(n => `<button role="menuitemradio" aria-checked="${n === trava(id)}" data-trava="${id} ${n}" data-k="op${n}">${n}%</button>`).join('')}</span><small>${g.mins === 10080 || id === 'gemini' ? 'Da semana. ' : ''}O resto fica para você.</small></div>`}${opcao(`data-tira="${id}"`, 'Tirar do painel', 'E o Claude não usa mais')}`
  }
  const l = Object.values(((ultimo || {}).estado || {}).contas || {}).filter(x => !x.saiu && (x.soma || x.id === ((ultimo.estado.mapa || {})[eu.cfg])))
  const c = l.find(x => x.id === id)
  if (!c) return ''
  const cheia = c.limite && (c.limite.fora || c.limite.pct >= 100) || c.cinco && c.cinco.pct >= 100
  return `<p>${placa(c, c.chave ? '' : 'claude')}<span>${c.saldo && c.saldo.diz ? `Saldo de ${c.saldo.diz}` : c.chave ? 'Pago por uso' : esc(email(c))}</span></p>${semEntrar(c) ? opcao(`data-entra="${esc(id)}"`, 'Entrar de novo') : cheia && l.length > 1 ? '' : opcao(`data-nova data-conta="${esc(id)}"`, 'Nova conversa nesta conta')}${opcao(`data-conecta="${esc(id)}"`, 'Conectores', 'Notion, Sentry e outros, nesta conta')}${opcao(`data-troca="${esc(id)}"`, c.chave ? 'Trocar a chave' : 'Trocar o e-mail', c.chave ? 'Do site do DeepSeek' : 'Entrar com outra assinatura')}${c.chave ? opcao(`data-credito="${esc(id)}"`, 'Colocar crédito', 'No site do DeepSeek') : ''}${l.length > 1 ? opcao(`data-tira="${esc(id)}"`, 'Tirar do painel', 'Continua com login, nada é apagado') : ''}`
}
const email = o => (eu.emails || {})[o.id] || o.email || ''
const doEmail = o => (email(o) ? `<span title="${esc(email(o))}">${esc(email(o))}</span><button data-troca="${esc(o.id)}" data-k="t${esc(o.id)}" title="Entrar com outro e-mail nesta conta" aria-label="Trocar o e-mail de ${esc(o.nome)}">Trocar</button>` : '')
const quem = (o, so) => (!so || gosto.compacto || some('emails') || !email(o) ? '' : `<div class="quem">${doEmail(o)}</div>`)
const junto = (linha, quem) => (quem ? `<div class="dupla">${linha}${quem}</div>` : linha)
const contas = (l, agora) => `<section class="contas${l.some(o => o.nome.length > 6) ? ' nomes' : ''}" data-k="contas">${l.map(o => junto(linha(o, l.length < 2, agora), quem(o, l.length < 2))).join('')}${OUTROS.map(o => outro(o, agora)).join('')}${maisUma()}</section>`

const daoConta = l => l.filter(o => o.limite && !parada(o) && !o.semLimite)
const conta = o => { const v = (gosto.conta || {})[o.id]; return v === undefined ? !OUTROS.includes(o) : v }
const contando = l => { const x = l.filter(conta); return COMPLETA && x.length ? x : l }
const cotas = () => naLateral().filter(o => !eu[o.id].velha && eu[o.id].pct >= 0)
const somam = l => [...daoConta(l.filter(conta)), ...cotas().filter(conta).map(o => ({ id: o.id, nome: o.nome, cor: o.cor, limite: { pct: eu[o.id].pct, zera: eu[o.id].zera } }))]
function total(contas, agora) {
  const l = somam(contas)
  if (l.length < 2 || !COMPLETA) return ''
  const usou = o => Math.min(100, o.limite.pct)
  const pct = l.reduce((t, o) => t + usou(o), 0) / l.length
  const ph = l.reduce((t, o) => t + ((o.previsao && o.previsao.agora.ph) || 0), 0)
  const r = ritmo(contando(contas), agora)
  const resta = l.filter(o => o.previsao).reduce((t, o) => t + 100 - usou(o), 0)
  const acaba = r >= 1.1 && ph ? agora + (resta / ph) * 3600 : 0
  const diz = !(pct >= 100) && !acaba ? '' : pct >= 100 ? `todas cheias, volta ${quando(Math.min(...l.map(o => o.limite.zera || Infinity)), agora)}` : `acaba ${quando(acaba, agora)}<em> nesse ritmo</em>`
  const cls = pct >= 100 ? 'grave' : acaba ? 'alerta' : ''
  const dica = `Cada cor é uma conta${gosto.conta ? ', só as que você escolheu no lápis' : ''}. Sobram ${100 - Math.round(pct)}%. ${acaba ? 'Nesse ritmo tudo acaba antes de zerar.' : 'Nesse ritmo dura até zerar.'}`
  return `<div class="todas" title="${esc(dica)}"><b>${gosto.conta ? 'Total' : 'Todas'}</b><span class="meio"><i class="soma">${l.map(o => `<i style="--k:${o.cor};width:${usou(o) / l.length}%"><b>${esc(o.nome)}</b></i>`).join('')}</i>${diz ? `<span class="diz ${cls}">${diz}</span>` : ''}</span><b class="num ${cls}">${Math.round(pct)}%</b></div>`
}

function juntas(c, todas) {
  const l = todas.filter(o => (o.soma || o === c) && !o.saiu).sort(vez)
  const fora = todas.filter(o => o.saiu).sort(vez)
  const grupos = [...l, ...fora.filter(o => o.agentes.some(a => a.tipo === 'conversa'))]
  const soma = f => grupos.reduce((t, o) => t + (f(o) || 0), 0)
  return {
    l, fora, grupos, serie: c.serie.map((_, i) => soma(o => o.serie[o.serie.length - c.serie.length + i])),
    min: soma(o => o.min), vps_min: soma(o => o.vps_min), sem_registro: soma(o => o.sem_registro),
    vps: grupos.every(o => o.vps == null) ? null : soma(o => o.vps), agentes: grupos.flatMap(o => o.agentes.map(a => ({ ...a, conta: o }))),
  }
}

function vazao(c) {
  const vivo = c.serie[c.serie.length - 1]
  const max = Math.max(1, ...c.serie)
  const dica = `Gasto no último minuto. Média de 10 minutos: ${k(c.min)}. O que o Claude escreve pesa mais, e o que ele relê pesa menos.${c.vps_min ? ` Em outro computador: ${k(c.vps_min)} por minuto.` : ''}`
  return `<span class="gasto" title="${esc(dica)}"><span class="num"><b>${k(vivo)}</b>/min</span><span class="serie">${c.serie.slice(-30).map(v => `<i style="height:${(v / max) * 100}%"></i>`).join('')}</span></span>`
}

function quantas(c, n) {
  const conta = f => c.agentes.filter(f).length
  const l = [[conta(a => a.tipo === 'ajudante' && !a.onde), 'de dentro das conversas'], [conta(a => a.tipo === 'robo' && !a.onde) + c.sem_registro, 'rodando sozinhos neste PC'], [c.vps || conta(a => a.onde), 'em outro computador']].filter(x => x[0])
  const ag = l.reduce((t, x) => t + x[0], 0)
  return `<span title="${l.map(x => x.join(' ')).join(', ')}">${n ? falas(n) : 'Nenhuma conversa'}${ag ? `, ${agentes(ag)}` : ''}</span>`
}

function chama(c) {
  const l = c.agentes.filter(a => a.tipo === 'conversa' && a.espera)
  return !l.length ? '' : `<button class="chama" data-ir="${esc(l[0].sid)}" data-conta="${esc(l[0].conta.id)}" data-k="chama" title="Abrir: ${esc(l[0].nome)}"><span>${l.length === 1 ? `<b>${esc(l[0].nome)}</b> espera você` : `<b>${l.length} conversas</b> esperam você`}</span></button>`
}

const mudou = () => (eu.mudou || []).map(m => `<div class="chama mudou"><span>${esc(m.txt)}</span><button class="pronto" data-desfaz="${esc(m.k)}" data-k="d${esc(m.k)}" title="Abre o navegador para entrar de novo com o e-mail de antes">Desfazer</button><button class="pronto" data-certo="${esc(m.k)}" data-k="s${esc(m.k)}" title="Fica com o e-mail de agora">Está certo</button></div>`).join('')

const semLogin = l => l.filter(o => (eu.login || {})[o.id]).map(o => `<button class="chama" data-entra="${esc(o.id)}" data-k="l${esc(o.id)}" title="Abre o navegador para você entrar de novo na ${esc(o.nome)}"><span><b>${esc(o.nome)}</b> ${esc(eu.login[o.id])}</span><em>${semEntrar(o) ? 'Entrar' : 'Renovar'}</em></button>`).join('')

const RAMOS = 5
const gasta = a => a.vivo ?? a.min
const XIS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg>'
const DITO = { indo: 'cancelando…', passo: 'vai parar<i> no próximo passo</i>', nao: 'não parou', ok: 'cancelado', fim: 'já tinha terminado' }
const comX = x => !!x.x && (!x.x.st || x.x.st === 'nao')
const botaoX = x => (comX(x) ? `<button class="corta" data-corta="${esc(x.id)}" data-k="x${esc(x.id)}" title="Cancelar este ajudante" aria-label="Cancelar o ajudante ${esc(x.nome)}">${XIS}</button>` : '')
const fechavel = a => !a.oficial && a.entry !== 'claude-vscode' && !a.onde
const fechar = (a, ativo) => (fechavel(a) ? `<button class="corta fecha" data-fecha="${esc(a.sid)}" data-conta="${esc(a.conta.id)}" data-k="q${esc(a.sid)}" title="Fechar${ativo ? '. Ela continua até terminar' : ' esta conversa'}" aria-label="Fechar a conversa ${esc(a.nome)}">${XIS}</button>` : '')
const ramo = (x, ir) => `<span ${ir}${comX(x) ? ' class="comx"' : ''} title="${esc(x.nome)}. ${x.onde ? `Roda na ${esc(x.onde)}. ` : ''}${x.x && x.x.st === 'passo' ? 'Vai parar no próximo passo dele' : x.x && x.x.diz ? esc(x.x.diz) : gasta(x) ? 'Gasto no último minuto' : 'O gasto aparece quando ele fecha uma resposta'}"><span>${esc(x.nome)}</span>${x.onde ? `<small>${esc(x.onde)}</small>` : ''}${x.x && x.x.st ? `<b class="diz-x ${x.x.st}">${DITO[x.x.st] || ''}</b>` : gasta(x) ? `<b class="num">${k(gasta(x))}</b>` : ''}${botaoX(x)}</span>`
const onde = (a, projeto) => (a.sid === eu.sid ? 'aqui' : a.pasta && a.pasta !== projeto ? a.pasta : '')
const visto = new Map()
function cartoes(c, serve) {
  const filhos = c.agentes.filter(a => a.tipo !== 'conversa')
  for (const a of c.agentes) if (a.tipo === 'conversa' && !visto.has(a.sid)) visto.set(a.sid, visto.size)
  return c.agentes
    .filter(a => a.tipo === 'conversa' && serve(a.nome, a.pasta, a.conta.nome))
    .map(a => {
      const aj = filhos.filter(f => (f.tipo === 'robo' ? f.dono : f.sid) === a.sid)
      return { a, aj, min: gasta(a) + aj.reduce((t, x) => t + gasta(x), 0), ativo: a.roda || aj.length + a.cinzas > 0 }
    })
    .map(x => ({ ...x, pede: x.a.espera || (!x.a.roda && x.a.sinal === 'pede'), fim: !x.ativo && x.a.sinal === 'pronta' }))
    .sort((x, y) => y.pede - x.pede || y.ativo - x.ativo || (y.a.sid === eu.sid) - (x.a.sid === eu.sid) || visto.get(x.a.sid) - visto.get(y.a.sid))
    .map(({ a, aj, min, ativo, pede: chama, fim }) => {
      const o = a.conta, conta = placa({ ...o, cor: o.cor || o.tom })
      const pct = a.ctx != null && a.teto ? Math.round((a.ctx / a.teto) * 100) : 0
      const cheio = pct < 60 ? '' : nivel(pct, 60, 85)
      const n = aj.length + a.cinzas
      const lugar = onde(a, c.projeto(a).nome)
      const faz = chama ? 'esperando a sua resposta' : ativo ? 'trabalhando' : fim ? 'terminou, e você ainda não viu' : 'parada'
      const muitos = aj.length > RAMOS
      const estado = `${a.sid === eu.sid ? ' esta' : ''}${chama ? ' pede' : ''}`
      const ir = `data-ir="${esc(a.sid)}" data-conta="${esc(a.conta.id)}"`
      const ramos = some('agentes') ? '' : aj.map(x => ramo(x, ir)).join('')
      const nomes = gosto.compacto && aj.length ? `. Ajudantes: ${aj.slice(0, RAMOS).map(x => esc(x.nome)).join(', ')}${muitos ? ` e mais ${aj.length - RAMOS}` : ''}` : ''
      const comeco = `<button class="cartao${ativo || chama || fim ? '' : ' quieta'}${estado}" ${ir} data-k="g${esc(a.sid)}" title="${a.sid === eu.sid ? 'Na sua frente' : 'Abrir'}: ${esc(a.nome)}${a.pasta ? `, projeto ${esc(a.pasta)}` : ''}, conta ${esc(o.nome)}${o.saiu ? ' (fora do painel)' : ''}. Agora: ${faz}${min ? `, gastando ${k(min)} por minuto` : ''}. Contexto: ${a.ctx == null ? 'começando' : `${k(a.ctx)} de ${k(a.teto || 0)}, ${pct}% cheio`}${nomes}"><i class="ponto">${MV.svg(chama ? 'pede' : ativo ? (a.roda && a.acao) || (aj.length + a.cinzas ? 'ajudante' : 'pensa') : fim ? 'pronta' : a.sinal === 'erro' ? 'erro' : 'parada')}</i><span class="l1"><b class="nome">${esc(a.nome)}</b>${lugar ? `<small>${esc(lugar)}</small>` : ''}`
      const pede = chama ? '<span class="resp">responda</span>' : fim ? '<span class="resp fim">terminou</span>' : ''
      if (gosto.compacto) return { a, html: `${comeco}${conta}</span><span class="l2">${n ? agentes(n) : ''}${pede}<b class="num pct ${cheio}">${a.ctx == null ? '–' : `${pct}%${pct >= 85 ? '<span class="cheia"> cheia</span>' : ''}`}</b></span></button>${fechar(a, ativo || a.espera)}` }
      const html = `${comeco}${a.cinzas || (n && some('agentes')) ? `<span class="num robos" title="${n} ${n1(n, 'ajudante')} desta conversa">${ROBO}${n}</span>` : ''}</span><span class="l2"><span class="num pct"><b>${a.ctx == null ? '–' : k(a.ctx)}</b>${a.ctx != null && a.teto ? `<span class="de"> de ${k(a.teto)}</span>` : ''}</span>${pede}${ativo && min ? `<span class="num">${k(min)}/min</span>` : ''}</span>${a.ctx == null ? `<span class="enche">${conta}</span>` : `<span class="enche ${cheio}">${conta}<i class="regua" style="--p:${Math.min(100, pct)}%"></i><b class="num">${pct}%</b></span>`}</button>${ramos && muitos ? `<div class="rola${estado}"><b>${aj.length} ajudantes</b><div class="arv" tabindex="0" role="group" aria-label="${aj.length} ajudantes desta conversa" data-k="m${esc(a.sid)}">${ramos}</div></div>` : ramos ? `<div class="rola poucos${estado}"><div class="arv">${ramos}</div></div>` : ''}${fechar(a, ativo || a.espera)}`
      return { a, html }
    })
}
function maisUma() {
  const [diz, dica] = eu.assinando ? [`Termine o login da ${eu.assinando}`, 'O navegador está esperando você. Clique para ver o terminal desse login']
    : eu.parou ? [`Continuar o login da ${eu.parou}`, 'Esse login parou no meio. Clique para continuar, ou para dar outro nome'] : ['Adicionar assinatura', 'Mais uma conta do Claude, o Codex ou o Antigravity']
  return `<button class="soma1" data-assina data-k="assina" title="${dica}">${MAIS}<span>${esc(diz)}</span></button>`
}
function projetos(agentes) {
  const l = agentes.filter(a => a.tipo === 'conversa')
  const dela = a => (a.repo === '?' ? '' : a.repo)
  const nomes = Object.fromEntries(l.filter(a => dela(a) && a.pasta).map(a => [a.pasta, a.repo]))
  const nome = a => dela(a) || nomes[a.pasta] || a.pasta || ''
  const reto = a => String(a.cwd || '').replace(/\\/g, '/').replace(/\/+$/, '')
  const pastas = {}
  for (const a of l) if (!dela(a) && !nomes[a.pasta] && a.cwd) (pastas[nome(a)] = pastas[nome(a)] || new Set()).add(reto(a).toLowerCase())
  return a => {
    const n = nome(a), p = pastas[n] && pastas[n].size > 1 && a.cwd ? reto(a) : ''
    return { id: n + (p && '|' + p.toLowerCase()), nome: n, de: p.split('/').slice(-2, -1)[0] || '' }
  }
}
const SETA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 6.5 3.5 3.5 3.5-3.5"/></svg>'
function rotulo(g, aberto) {
  const diz = g.nome || 'Sem pasta', la = g.l.find(x => x.a.pasta === g.nome) || g.l[0]
  return `<h3 class="rotulo"><button class="dobra" data-dobra="${esc(g.id)}" data-k="j${esc(g.id)}" aria-expanded="${aberto}" title="${aberto ? 'Recolher' : 'Mostrar'} ${esc(diz)}: ${g.l.length} ${n1(g.l.length, 'conversa')}">${SETA}<b>${esc(diz)}</b>${g.de ? `<small>${esc(g.de)}</small>` : ''}<span class="num">${g.l.length}</span></button>${g.nome ? `<button class="mais" data-nova data-perto="${esc(la.a.sid)}" data-conta="${esc(la.a.conta.id)}" data-k="n${esc(g.id)}" title="Nova conversa em ${esc(diz)}" aria-label="Nova conversa em ${esc(diz)}">${MAIS}</button>` : ''}</h3>`
}
const limpo = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
function lista(c, recentes, agora) {
  const acha = limpo(busca || '')
  const serve = (...t) => limpo(t.join(' ')).includes(acha)
  c.projeto = projetos(c.agentes)
  const cards = cartoes(c, serve)
  const por = {}
  for (const x of cards) { const p = c.projeto(x.a); (por['p' + p.id] = por['p' + p.id] || { ...p, l: [] }).l.push(x) }
  const grupos = Object.values(por).sort((x, y) => !x.nome - !y.nome || x.nome.localeCompare(y.nome, 'pt', { sensitivity: 'base', numeric: true }) || x.id.localeCompare(y.id)).map(g => {
    const aberto = !!acha || !(gosto.dobra || []).includes(g.id)
    return `<div class="grupo" data-k="w${esc(g.id)}">${rotulo(g, aberto)}${aberto ? g.l.map(x => `<div class="delas" style="--k:${x.a.conta.cor || x.a.conta.tom || 'var(--fraco)'}">${x.html}</div>`).join('') : ''}</div>`
  }).join('')
  const achadas = acha ? recentes.filter(x => serve(x.nome, x.pasta, x.conta.nome)).map(x => item(x, agora)).join('') : ''
  const topo = busca == null ? `<h2>${quantas(c, cards.length)}${botaoPasta()}${cards.length + recentes.length ? icone('busca', `Achar uma conversa pelo nome (${/Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl'}+F)`, 'M11.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0zM10.3 10.3l3.4 3.4') : ''}${icone('compacto', 'Modo compacto: cabe mais na tela', 'M3 8h10M8 1.8v3.4M6.2 3.6 8 5.4l1.8-1.8M8 14.2v-3.4M6.2 12.4 8 10.6l1.8 1.8', gosto.compacto === true)}${icone('daltonico', 'Cores para daltônicos', 'M1.6 8S3.9 3.9 8 3.9 14.4 8 14.4 8 12.1 12.1 8 12.1 1.6 8 1.6 8zM9.9 8a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0z', gosto.daltonico === true)}${icone('edita', 'Mudar as contas, a ordem e o que aparece aqui', 'm3 13 .6-2.8 7-7a1.2 1.2 0 0 1 1.7 0l.5.5a1.2 1.2 0 0 1 0 1.7l-7 7z')}${eu.solto ? icone('lado', LADO, 'M2.5 3.5h11v9h-11zM6 3.5v9M12 8H8.4M9.9 6.4 8.3 8l1.6 1.6', undefined, `<span>${LADO}</span>`) : APP ? icone('casa', 'Mais opções', 'M4 8a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0zM8.5 8a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0zM13 8a.5.5 0 1 1-1 0 .5.5 0 0 1 1 0z') : eu.topo ? '' : icone('solta', 'Soltar o painel em uma janela só dele', 'M7 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9M9.5 2.5h4v4M13.5 2.5 7.8 8.2')}</h2>`
    : `<h2><input class="busca" data-k="busca" placeholder="Nome da conversa" aria-label="Achar uma conversa pelo nome" spellcheck="false" value="${esc(busca)}"><button class="pronto" data-busca data-k="fecha">Fechar</button></h2>`
  return `<section class="abertas">${topo}<div class="cartoes" data-k="lista">${grupos + (achadas && `<div class="velhas" data-k="w">${achadas}</div>`) || (acha ? '<div class="fraco">Nenhuma conversa com esse nome.</div>' : busca == null && !c.agentes.length && !c.sem_registro && !c.vps ? '<div class="fraco">Silêncio não gasta token.</div>' : '')}</div></section>`
}
const item = (x, agora) => `<button class="item" data-ir="${esc(x.sid)}" data-conta="${esc(x.conta.id)}" data-k="r${esc(x.sid)}" title="Abrir: ${esc(x.nome)}${x.conta.cor ? `, conta ${esc(x.conta.nome)}` : ''}"><span class="nome">${esc(x.nome)}</span>${x.pasta ? `<small>${esc(x.pasta)}</small>` : ''}<span class="fraco num">${dur(agora - x.t)}</span>${placa(x.conta)}</button>`

const PASTA ='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12V4.2c0-.4.3-.7.7-.7h3.4l1.6 1.8h5.6c.4 0 .7.3.7.7v6c0 .4-.3.7-.7.7H2.7c-.4 0-.7-.3-.7-.7z"/></svg>'
const botaoPasta = () => (eu.pasta ? `<button class="onde" data-pasta data-k="pasta" title="As próximas conversas nascem na pasta ${esc(eu.pasta.nome)}. Clique para mudar">${PASTA}<span>${esc(eu.pasta.nome)}</span></button>` : '')

function arruma({ l, fora }) {
  const so = l.length < 2, aqui = naLateral(), soma = [...l.filter(o => !o.semLimite), ...cotas()]
  const fixa = (o, botao) => `<div class="fixa">${placa({ ...o, cor: o.cor || o.tom })}${botao}</div>`
  const voltar = o => fixa(o, `<button data-volta="${esc(o.id)}" data-k="f${esc(o.id)}" aria-label="Voltar com ${esc(o.nome)} para o painel">Voltar</button>`)
  const contas = l.map(o => so ? fixa(o, '') : `<div class="pega" role="group" tabindex="0" data-conta="${esc(o.id)}" data-k="o${esc(o.id)}" aria-label="${esc(o.nome)}, use as setas para mudar a ordem" title="Arraste, ou use as setas do teclado"><i class="alca" aria-hidden="true"></i>${placa(o)}${doEmail(o)}${tirar(o, 'f' + o.id)}</div>`)
  const saidas = [...fora, ...OUTROS.filter(o => eu[o.id] && eu[o.id].fora)].map(voltar)
  const partes = [
    (!so || aqui.length > 0) && [so ? 'Contas' : 'Ordem das contas', `<div class="ordem">${contas.join('')}${aqui.map(o => fixa(o, `<span>${o.sub(eu[o.id])}</span>${tirar(o, 'f' + o.id)}`)).join('')}</div>`, !so && gosto.ordem ? '<button class="pronto" data-automatica data-k="auto" title="Volta a ordem de antes' + (COMPLETA ? ': primeiro a que zera antes' : '') + '">Automática</button>' : ''],
    saidas.length && ['Fora do painel', `<div class="ordem">${saidas.join('')}</div>`, ''],
    COMPLETA && !some('todas') && soma.length > 1 && ['O que entra no total', `<div>${soma.map(o => `<button class="peca" role="switch" aria-checked="${conta(o)}" data-soma="${esc(o.id)}" data-k="s${esc(o.id)}"><span>${esc(o.nome)}</span><i></i></button>`).join('')}</div>`, ''],
    ['O que mostrar aqui', `<div>${PECAS.filter(p => p[0] === 'todas' ? soma.length > 1 : !['agentes', 'emails'].includes(p[0]) || !gosto.compacto).map(([id, nome]) => `<button class="peca" role="switch" aria-checked="${!some(id)}" data-peca="${id}" data-k="p${id}"><span>${(so && { contas: 'Limite da semana', emails: 'E-mail da conta' }[id]) || nome}</span><i></i></button>`).join('')}</div>`, ''],
  ].filter(Boolean)
  const app = eu.podeFora ? '<button class="soma1" data-abrefora data-k="abrefora" title="Abre o CRAUDE numa janela própria, sem o VS Code, e cria o atalho"><svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M7 3.5H3.5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V9M9.5 2.5h4v4M13.5 2.5 7.8 8.2"/></svg><span>Abrir fora do VS Code</span></button>' : ''
  return `<section class="abertas arruma"><div class="cartoes" data-k="lista">${partes.map(([titulo, corpo, mais], i) => `<h2><span>${titulo}</span>${mais}${i ? '' : '<button class="pronto" data-edita data-k="edita">Pronto</button>'}</h2>${corpo}`).join('')}${app}</div></section>`
}
function avisoSaiu({ fora }) {
  const o = saiu && (OUTROS.some(x => x.id === saiu) ? eu[saiu] && eu[saiu].fora && OUTROS.find(x => x.id === saiu) : fora.find(x => x.id === saiu))
  return !o ? '' : `<div class="saiu" role="status"><span>${esc(o.nome)} saiu do painel.</span><button class="pronto" data-volta="${esc(o.id)}" data-k="${arrumando ? 'desfaz' : `f${esc(o.id)}`}">Desfazer</button></div>`
}

const NOVA = `<button class="nova" data-nova data-k="nova">${MAIS}Nova conversa</button>`

const LADO = 'Voltar para a lateral'
const FORA = `<button class="troca" data-lado data-k="lado" title="Traz o painel de volta para cá">O painel está solto<span>${LADO}</span></button>`

function tela(m) {
  if (m.fora) return FORA
  eu = m.eu || eu
  if (!COMPLETA) eu.primeira = undefined
  gosto = eu.gosto || gosto
  const e = m.estado
  const falha = m.erro || (e && e.erro)
  const cedo = NOVA + (eu.pasta ? `<h2>${botaoPasta()}</h2>` : '')
  const folha = eu.conectores && typeof telaConectores === 'function' && telaConectores()
  if (folha && (falha || !e || !e.contas)) return folha
  if (falha) return `${cedo}<div class="placar grave"><b>O medidor parou</b><span>Ele tenta de novo sozinho.</span><span class="fraco">${esc(falha)}</span></div>`
  if (!e || !e.contas) return `${cedo}<div class="fraco">Medindo. A primeira vez leva uns 10 segundos.</div>${'<div class="osso"></div>'.repeat(4)}`
  const agora = Date.now() / 1000
  const c = e.contas[e.mapa[eu.cfg]]
  if (folha && !c) return folha
  if (!c) return `${cedo}<div class="fraco">Clique em Nova conversa para começar. O CRAUDE usa o Claude Code instalado neste computador, com o seu login.</div>`
  const todas = Object.values(e.contas)
  const geral = juntas(c, todas)
  if (folha) return chama(geral) + folha
  const varias = geral.l.length > 1
  raiz.style.setProperty('--n', Math.max(eu.gemini && !eu.gemini.fora ? 6 : 5, ...geral.l.map(o => o.nome.length)))
  const r = ritmo(COMPLETA ? contando(geral.l) : [e.contas[eu.nova] || c], agora)
  const [cls, titulo, frase] = veredito(e.contas[eu.nova] || c, r, geral)
  const abertas = new Set(geral.agentes.map(a => a.sid))
  const recentes = Object.entries(e.mapa)
    .filter(([, id]) => geral.l.includes(e.contas[id]))
    .flatMap(([cfg, id]) => [{ cwd: eu.cwd }, ...(eu.pasta ? [eu.pasta] : [])].flatMap(p => (e.recentes[cfg + '|' + p.cwd] || []).map(x => ({ ...x, conta: e.contas[id], pasta: p.nome || x.pasta }))))
    .filter(x => !abertas.has(x.sid))
    .sort((x, y) => y.t - x.t)
  const conecta = typeof telaConectores === 'function' ? CONECTORES : ''
  const passo = r == null ? '' : `Ritmo ${r.toFixed(1).replace('.', ',')}x: abaixo de 1x o limite dura até zerar, acima acaba antes.`
  const troca = m.trocando ? `<div class="troca" role="status"><b>Versão nova</b><span>Atualizando…</span></div>` : m.nova ? `<button class="troca" data-atualiza data-k="troca" title="Troca para a versão ${esc(m.nova)} sem recarregar a janela. Nenhuma conversa para"><b>Versão nova pronta</b><span>Atualizar agora</span></button>` : ''
  return `${NOVA}${troca}${agora - e.t > 20 ? `<div class="fraco">Números de ${agora - e.t < 60 ? Math.round(agora - e.t) + ' s' : dur(agora - e.t)} atrás. Atualizando.</div>` : ''}
<section class="topo">${chama(geral)}${mudou()}${semLogin(geral.l)}<div class="fala ${cls}" title="${esc(`${frase}${frase && passo ? '. ' : ''}${passo}`)}"><b>${titulo}</b><span class="lado">${some('gasto') ? '' : vazao(geral)}</span><span class="frase">${some('contas') ? esc(frase) : ''}</span></div>${!some('todas') ? total(geral.l, agora) : ''}
${contas(geral.l, agora)}${avisoSaiu(geral)}</section>
${PUXA}${arrumando ? arruma(geral) : lista(geral, recentes, agora)}
${recentes.length || conecta ? `<div class="ultimas">${vendoUltimas ? `<div class="lista" role="menu">${recentes.slice(0, 5).map(x => item(x, agora)).join('')}</div>` : ''}${recentes.length ? `<button class="rodape" data-ultimas data-k="ultimas" aria-haspopup="menu" aria-expanded="${vendoUltimas}">Últimas conversas<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 9.5 3.5-3.5 3.5 3.5"/></svg></button>` : ''}${conecta}</div>` : ''}`
}

let rolado = {}
let anotado, anotando
const chave = e => (innerWidth < 760 || e.matches('.arv') ? '' : 'L') + e.dataset.k
const rolam = () => raiz.querySelectorAll('.contas, .cartoes, .grupo, .velhas, .rolo, .rola > .arv')
function olhaRolado() {
  for (const e of rolam()) e.scrollTop || e.scrollLeft ? (rolado[chave(e)] = [e.scrollTop, e.scrollLeft]) : delete rolado[chave(e)]
}
function anota() {
  olhaRolado()
  const lugar = { busca, ultimas: vendoUltimas, arruma: arrumando, rolado, ...(eu.conectores && eu.conectores.novo ? { conector: rascunho } : {}) }
  if (JSON.stringify(lugar) === anotado) return
  anotado = JSON.stringify(lugar)
  const { url, ...resto } = lugar.conector || {}
  vs.setState(lugar.conector ? { ...lugar, conector: resto } : lugar)
  vs.postMessage({ tipo: 'lugar', lugar })
}
const anotaLogo = () => (clearTimeout(anotando), (anotando = setTimeout(anota, 200)))

document.head.append(Object.assign(document.createElement('style'), { textContent: MV.css }))
let posto = ''
function desenha() {
  if (!ultimo || apertado) return
  const { dataset, selectionStart: letra } = document.activeElement || {}
  const foco = dataset && dataset.k
  olhaRolado()
  anotaLogo()
  const h = tela(ultimo)
  for (const q of ['compacto', 'daltonico']) document.body.classList.toggle(q, gosto[q] === true)
  raiz.style.setProperty('--alto', gosto.alto ? gosto.alto + 'vh' : '')
  document.body.classList.toggle('solto', !!eu.solto || (APP && name === 'solto'))
  if (h === posto) return poeOpcoes()
  raiz.innerHTML = posto = h
  for (const x of document.getAnimations()) if (/^mv-/.test(x.animationName)) x.startTime = 0 // a lista é refeita sem a animação voltar ao começo
  for (const e of rolam()) if (rolado[chave(e)]) [e.scrollTop, e.scrollLeft] = rolado[chave(e)]
  const vai = vaiPara && raiz.querySelector(`[data-k="${CSS.escape(vaiPara)}"]`)
  if (vai) vaiPara = undefined
  const el = vai || (foco && raiz.querySelector(`[data-k="${CSS.escape(foco)}"]`))
  if (el) el.focus({ preventScroll: true })
  if (el && letra != null && el.setSelectionRange) el.setSelectionRange(letra, letra)
  poeOpcoes()
}
let folha, vaiPara
function poeOpcoes() {
  if (aberta === undefined) return
  const linha = raiz.querySelector(`[data-opcoes="${CSS.escape(aberta)}"]`), h = linha ? opcoesDe(aberta) : ''
  if (!h) return fechaOpcoes()
  if (folha.dito !== h) {
    const k = folha.contains(document.activeElement) && document.activeElement.dataset.k
    folha.innerHTML = folha.dito = h
    const e = k && folha.querySelector(`[data-k="${CSS.escape(k)}"]`)
    if (e) e.focus({ preventScroll: true })
  }
  folha.hidden = false
  const r = linha.getBoundingClientRect(), v = linha.closest('.contas').getBoundingClientRect()
  if (r.bottom < v.top + 4 || r.top > v.bottom - 4) return fechaOpcoes()
  const a = folha.offsetHeight
  folha.style.top = Math.max(4, r.bottom + a + 6 > innerHeight ? (r.top - a - 2 > 4 ? r.top - a - 2 : innerHeight - a - 4) : r.bottom + 2) + 'px'
  folha.style.left = Math.max(8, r.right - folha.offsetWidth) + 'px'
}
function abreOpcoes(id) {
  if (!folha) {
    document.body.append(Object.assign((folha = document.createElement('div')), { id: 'opcoes', hidden: true }))
    folha.setAttribute('role', 'menu')
    folha.addEventListener('click', clique)
    folha.addEventListener('keydown', ev => {
      const n = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -1, ArrowRight: 1 }[ev.key], l = [...folha.querySelectorAll('button')].filter(b => !b.closest('[inert]'))
      if (ev.key === 'Tab') return fechaOpcoes(true)
      if (n) ev.preventDefault(), l.at((l.indexOf(document.activeElement) + n) % l.length).focus()
    })
  }
  fechaOpcoes()
  aberta = id
  poeOpcoes()
  for (const e of raiz.querySelectorAll('[data-opcoes]')) e.setAttribute('aria-expanded', e.dataset.opcoes === id)
  const e = folha.querySelector('button')
  if (e) e.focus({ preventScroll: true })
}
function fechaOpcoes(volta) {
  if (aberta === undefined) return
  const linha = raiz.querySelector(`[data-opcoes="${CSS.escape(aberta)}"]`)
  aberta = undefined
  folha.hidden = true
  if (linha) linha.setAttribute('aria-expanded', false)
  if (linha && volta) linha.focus({ preventScroll: true })
}
addEventListener('pointerdown', ev => aberta !== undefined && !ev.target.closest('#opcoes, [data-opcoes]') && fechaOpcoes())
addEventListener('resize', () => fechaOpcoes())
addEventListener('blur', () => fechaOpcoes())
raiz.addEventListener('scroll', ev => aberta !== undefined && ev.target.matches && ev.target.matches('.contas') && poeOpcoes(), true)

raiz.addEventListener('scroll', anotaLogo, true)

addEventListener('message', ev => {
  const chegou = ev.data.eu && !(ultimo && ultimo.eu)
  ultimo = ev.data
  if (chegou) ({ busca = null, ultimas: vendoUltimas = false, arruma: arrumando = false, rolado = {}, conector: rascunho = {} } = ultimo.lugar || {})
  desenha()
})
const doTopo = () => rolam().forEach(e => e.matches('.arv') || (e.scrollTop = e.scrollLeft = 0))
function procura(sim) {
  doTopo()
  busca = sim ? busca || '' : null
  arrumando = apertado = false
  desenha()
  const el = raiz.querySelector('[data-k="busca"]')
  if (el) el.focus({ preventScroll: true })
}
addEventListener('keydown', ev => {
  if (ev.key === 'Escape') return aberta !== undefined ? fechaOpcoes(true) : vendoUltimas ? ultimas(false) : busca != null && procura(false)
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'f' && raiz.querySelector('[data-k="busca"]')) ev.preventDefault(), procura(true)
})
raiz.addEventListener('input', ev => {
  if ((ev.target.dataset || {}).campo) return
  busca = ev.target.value
  if (!ev.isComposing) desenha()
})
raiz.addEventListener('compositionstart', () => (apertado = true))
raiz.addEventListener('compositionend', () => ((apertado = false), desenha()))
function ultimas(sim) {
  vendoUltimas = sim
  apertado = false
  desenha()
  const el = raiz.querySelector(sim ? '.lista .item' : '.rodape')
  if (el) el.focus({ preventScroll: true })
}
addEventListener('click', ev => vendoUltimas && !ev.target.closest('.ultimas') && ultimas(false))
addEventListener('pointerdown', () => (apertado = true))
function guarda(novo) {
  gosto = { ...gosto, ...novo }
  if (ultimo && ultimo.eu) ultimo.eu.gosto = gosto
  vs.postMessage({ tipo: 'gosto', gosto })
  apertado = false
  desenha()
}
let saiu, calando
function tira(id, sim) {
  const onde = OUTROS.some(o => o.id === id) ? 'some' : 'fora'
  const l = (gosto[onde] || []).filter(x => x !== id)
  if (sim) clearTimeout(calando), (saiu = id), (calando = setTimeout(() => ((saiu = null), desenha()), 10000))
  guarda({ [onde]: sim ? [...l, id] : l })
}
const PUXA = '<div class="puxa" role="separator" aria-orientation="horizontal" tabindex="0" data-k="puxa" aria-label="Espaço das contas. Use as setas para mudar" title="Arraste para dividir o espaço. Dois cliques: automático"></div>'
const doAlto = () => { const e = raiz.querySelector('.contas'); return e ? (e.getBoundingClientRect().height / innerHeight) * 100 / (Number(getComputedStyle(raiz).zoom) || 1) : 40 }
const cabe = v => {
  const e = raiz.querySelector('.contas')
  return Math.round(Math.max(5, Math.min(85, (e.scrollHeight / innerHeight) * 100, v)) * 10) / 10
}
raiz.addEventListener('pointerdown', ev => {
  const e = ev.target.closest('.puxa')
  if (!e) return
  const y = ev.clientY, de = doAlto(), z = Number(getComputedStyle(raiz).zoom) || 1
  let v
  e.setPointerCapture(ev.pointerId)
  e.classList.add('indo')
  e.onpointermove = m => raiz.style.setProperty('--alto', (v = cabe(de + ((m.clientY - y) / innerHeight) * 100 / z)) + 'vh')
  e.onpointerup = e.onpointercancel = () => {
    e.onpointermove = e.onpointerup = e.onpointercancel = null
    e.classList.remove('indo')
    if (v !== undefined) guarda({ alto: v })
  }
})
raiz.addEventListener('dblclick', ev => ev.target.closest('.puxa') && guarda({ alto: undefined }))
const naTela = () => [...raiz.querySelectorAll('.pega')].map(e => e.dataset.conta)
raiz.addEventListener('pointerdown', ev => {
  const e = ev.target.closest('.pega')
  if (!e || ev.target.closest('button')) return
  const antes = String(naTela())
  e.setPointerCapture(ev.pointerId)
  e.classList.add('indo')
  e.onpointermove = m => {
    const y = x => x.getBoundingClientRect()
    const o = [...raiz.querySelectorAll('.pega')].find(x => x !== e && m.clientY > y(x).top && m.clientY < y(x).bottom)
    if (o) o[y(e).top < y(o).top ? 'after' : 'before'](e)
  }
  e.onpointerup = e.onpointercancel = () => {
    e.onpointermove = e.onpointerup = e.onpointercancel = null
    e.classList.remove('indo')
    if (String(naTela()) !== antes) guarda({ ordem: naTela() })
  }
})
raiz.addEventListener('keydown', ev => {
  const t = ev.target
  const e = t.closest('.pega')
  const n = { ArrowUp: -1, ArrowDown: 1 }[ev.key]
  if (ev.key === 'Enter' && t.matches('.busca')) return ev.preventDefault(), (raiz.querySelector('.cartoes [data-ir]') || t).click()
  if (n && t.matches('.puxa')) return ev.preventDefault(), guarda({ alto: cabe(doAlto() + 4 * n) })
  if (!n || t.closest('.arv')) return
  if (!e) {
    const l = [...raiz.querySelectorAll('.cartao, .item')].filter(x => t.compareDocumentPosition(x) & (n > 0 ? 4 : 2))
    if (l.length) ev.preventDefault(), l.at(n > 0 ? 0 : -1).focus()
    return
  }
  ev.preventDefault()
  const l = naTela(), i = l.indexOf(e.dataset.conta)
  if (l[i + n] === undefined) return
  ;[l[i], l[i + n]] = [l[i + n], l[i]]
  guarda({ ordem: l })
})
for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, () => setTimeout(() => apertado && ((apertado = false), desenha()), 0))
function corta(id) {
  for (const c of Object.values((ultimo.estado || {}).contas || {})) for (const a of c.agentes) if (a.id === id) a.x = { st: 'indo' }
  apertado = false
  desenha()
  vs.postMessage({ tipo: 'corta', id })
}
function fecha(sid, conta) {
  const l = [...raiz.querySelectorAll('.cartao')].map(e => e.dataset.k), i = l.indexOf('g' + sid), contas = Object.values((ultimo.estado || {}).contas || {})
  for (const c of contas) c.agentes = c.agentes.filter(a => a.sid !== sid || a.tipo !== 'conversa' || a.roda || a.espera || c.agentes.some(f => f.tipo !== 'conversa' && (f.tipo === 'robo' ? f.dono : f.sid) === sid))
  if (!contas.some(c => c.agentes.some(a => a.sid === sid && a.tipo === 'conversa'))) vaiPara = l[i + 1] || l[i - 1] || 'nova'
  apertado = false
  desenha()
  vs.postMessage({ tipo: 'fecha', sid, conta })
}
function clique(ev) {
  const b = ev.target.closest('button, .rola [data-ir]')
  if (!b) return
  const { opcoes, pausa, trava: ate, conecta } = b.dataset
  if (opcoes) return (apertado = false), aberta === opcoes ? fechaOpcoes(true) : abreOpcoes(opcoes)
  if (pausa) return guarda({ pausa: pausada(pausa) ? gosto.pausa.filter(x => x !== pausa) : [...(gosto.pausa || []), pausa] })
  if (b.dataset.soma) return guarda({ conta: { ...gosto.conta, [b.dataset.soma]: b.getAttribute('aria-checked') !== 'true' } })
  if (ate) return guarda({ trava: { ...gosto.trava, [ate.split(' ')[0]]: Number(ate.split(' ')[1]) } })
  if (folha && folha.contains(b)) fechaOpcoes(true), b.dataset.tira && (vaiPara = 'f' + b.dataset.tira)
  if (conecta) return vs.postMessage({ tipo: 'conectores', faz: 'abre', conta: conecta })
  if (b.dataset.corta) return corta(b.dataset.corta)
  if (b.dataset.fecha) return ev.detail > 1 ? undefined : fecha(b.dataset.fecha, b.dataset.conta)
  if (b.dataset.tira || b.dataset.volta) return tira(b.dataset.tira || b.dataset.volta, !!b.dataset.tira)
  if ('edita' in b.dataset) return (arrumando = !arrumando), (apertado = false), doTopo(), desenha()
  if ('busca' in b.dataset) return procura(busca == null)
  for (const q of ['compacto', 'daltonico']) if (q in b.dataset) return guarda({ [q]: !gosto[q] })
  if ('assina' in b.dataset) return vs.postMessage({ tipo: 'assina', qual: b.dataset.assina || undefined })
  if ('abrefora' in b.dataset) return vs.postMessage({ tipo: 'abrefora' })
  if ('solta' in b.dataset || 'lado' in b.dataset) return anota(), vs.postMessage({ tipo: 'solta' in b.dataset ? 'solta' : 'lado' })
  if ('casa' in b.dataset) return vs.postMessage({ tipo: 'casa', faz: 'mais' })
  if ('automatica' in b.dataset) return guarda({ ordem: undefined })
  if (b.dataset.dobra != null) return guarda({ dobra: (gosto.dobra || []).includes(b.dataset.dobra) ? gosto.dobra.filter(p => p !== b.dataset.dobra) : [b.dataset.dobra, ...(gosto.dobra || [])] })
  if (b.dataset.peca) return guarda({ some: some(b.dataset.peca) ? gosto.some.filter(p => p !== b.dataset.peca) : [...(gosto.some || []), b.dataset.peca] })
  if ('ultimas' in b.dataset) return ultimas(!vendoUltimas)
  if (vendoUltimas && b.dataset.ir) ultimas(false)
  if (busca != null && b.dataset.ir) procura(false)
  if ('pasta' in b.dataset) vs.postMessage({ tipo: 'pasta' })
  else if ('nova' in b.dataset) vs.postMessage({ tipo: 'nova', conta: b.dataset.conta, ...(b.dataset.perto ? { perto: b.dataset.perto } : {}) })
  else if ('atualiza' in b.dataset) vs.postMessage({ tipo: 'atualiza' })
  else if (b.dataset.troca) vs.postMessage({ tipo: 'troca', conta: b.dataset.troca })
  else if (b.dataset.credito) vs.postMessage({ tipo: 'credito' })
  else if (b.dataset.desfaz) vs.postMessage({ tipo: 'desfaz', pasta: b.dataset.desfaz })
  else if (b.dataset.certo) vs.postMessage({ tipo: 'certo', pasta: b.dataset.certo })
  else if (b.dataset.entra) vs.postMessage({ tipo: 'entra', conta: b.dataset.entra })
  else if (b.dataset.ir) vs.postMessage({ tipo: 'ir', sid: b.dataset.ir, conta: b.dataset.conta })
}
raiz.addEventListener('click', clique)
raiz.innerHTML = tela({})
vs.postMessage({ tipo: 'pronto' })
