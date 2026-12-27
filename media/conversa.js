const vs = acquireVsCodeApi()
const $ = id => document.getElementById(id)
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
let anexos = []
let vistas = new Map()
const COMPLETA = 'completa' in document.body.dataset
const LONGA = 320

let itens = []
let resultados = new Map()
let info = {}
let guarda = vs.getState() || {}
const inicial = guarda
let tudo = !!guarda.tudo
const abertos = new Map()

function linha(s) {
  const guardados = []
  const poe = h => `\u0000${guardados.push(h) - 1}\u0000`
  s = s.replace(/\u0000/g, '')
  s = s.replace(/`([^`]+)`/g, (_, c) => poe(`<code>${/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? `<i class="cor" style="background:${c}"></i>` : ''}${esc(c)}</code>`))
  s = s.replace(/\[([^\]]+)\]\(([^)\s\u0000]+)\)/g, (_, t, u) =>
    poe(/^https?:/.test(u) ? `<a href="${esc(u)}">${esc(t)}</a>` : `<a href="#" data-arq="${esc(u)}">${esc(t)}</a>`))
  s = s.replace(/https?:\/\/[^\s<>)\]\u0000]+[^\s<>)\].,;:!?\u0000]/g, u => poe(`<a href="${esc(u)}">${esc(u)}</a>`))
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<s>$1</s>')
  const volta = t => t.replace(/\u0000(\d+)\u0000/g, (_, i) => volta(guardados[i]))
  return volta(s)
}

const objeto = (cod, ling) => {
  const dif = /^diff|^patch/i.test(ling)
  const pronto = /^(html|svg)$/i.test(ling)
  const corpo = dif ? cod.split('\n').map(l => (/^\+/.test(l) ? `<ins>${esc(l)}</ins>` : /^-/.test(l) ? `<del>${esc(l)}</del>` : `<span>${esc(l) || ' '}</span>`)).join('') : esc(cod)
  return `<figure class="obj"${pronto && cod.length < 1e5 ? ' data-auto' : ''}><figcaption><span>${dif ? 'O que mudou' : pronto ? 'Exemplo' : /^(ba|z|k)?sh|shell|power|cmd|console/i.test(ling) ? 'Comando' : ling ? 'Código' : 'Texto'}</span><span>${pronto ? '<button data-pronto>Ver pronto</button> ' : ''}<button data-copia>Copiar</button></span></figcaption><pre${dif ? ' class="dif"' : ''}>${corpo}</pre></figure>`
}

function celula(c) {
  const p = c.match(/^(?:<strong>)?(\d+(?:[.,]\d+)?)\s?%(?:<\/strong>)?$/)
  if (p) return `<td class="pct"><span>${c}</span><i style="--p:${Math.min(100, parseFloat(p[1].replace(',', '.')))}%"></i></td>`
  return `<td${/^(R\$|US\$)?\s?-?[\d.,]+(\s?(s|ms|min|h|MB|GB|KB|k|M))?$/.test(c) ? ' class="nu"' : ''}>${c}</td>`
}

function md(txt) {
  const ls = txt.replace(/\r/g, '').split('\n')
  const out = []
  const ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/
  let i = 0
  while (i < ls.length) {
    const l = ls[i]
    const cerca = l.match(/^\s*(```+|~~~+)\s*(\S*)/)
    if (cerca) {
      const corpo = []
      for (i++; i < ls.length && !ls[i].trim().startsWith(cerca[1]); i++) corpo.push(ls[i])
      i++
      out.push(objeto(corpo.join('\n'), cerca[2]))
      continue
    }
    if (!l.trim()) { i++; continue }
    const h = l.match(/^(#{1,6})\s+(.*)$/)
    if (h) { out.push(`<h3>${linha(h[2])}</h3>`); i++; continue }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue }
    if (/^\s*>/.test(l)) {
      const q = []
      for (; i < ls.length && /^\s*>/.test(ls[i]); i++) q.push(ls[i].replace(/^\s*>\s?/, ''))
      out.push(`<blockquote>${md(q.join('\n'))}</blockquote>`)
      continue
    }
    if (l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(ls[i + 1] || '')) {
      const cel = s => s.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => linha(c.trim()))
      const cab = cel(l)
      const corpo = []
      for (i += 2; i < ls.length && ls[i].includes('|'); i++) corpo.push(cel(ls[i]))
      out.push(`<div class="tab"><table><tr>${cab.map(c => `<th>${c}</th>`).join('')}</tr>${corpo.map(r => `<tr>${r.map(celula).join('')}</tr>`).join('')}</table></div>`)
      continue
    }
    if (ITEM.test(l)) {
      const lis = []
      for (; i < ls.length; i++) {
        const m = ls[i].match(ITEM)
        if (m) lis.push([Math.min(3, Math.floor(m[1].length / 2)), /\d/.test(m[2]) ? m[2].replace(')', '.') : '•', m[3]])
        else if (ls[i].trim() && /^\s+/.test(ls[i]) && !/^\s*(```|~~~)/.test(ls[i])) lis[lis.length - 1][2] += '\n' + ls[i].trim()
        else break
      }
      out.push(`<ul>${lis.map(([n, m, t]) => `<li class="n${n}">${/^\[[ xX]\]\s/.test(t) ? `<i class="caixa${t[1] === ' ' ? '' : ' feita'}"></i>` : `<i>${m}</i>`}<span>${linha(t.replace(/^\[[ xX]\]\s+/, '')).replace(/\n/g, '<br>')}</span></li>`).join('')}</ul>`)
      continue
    }
    const p = [l]
    for (i++; i < ls.length && ls[i].trim() && !/^\s*(```|~~~|#{1,6}\s|>)/.test(ls[i]) && !ITEM.test(ls[i]); i++) p.push(ls[i])
    out.push(`<p>${p.map(linha).join('<br>')}</p>`)
  }
  return out.join('')
}

function selos(txt) {
  const s = []
  const corpo = txt.split('\n').filter(l => {
    const t = l.trim().replace(/^[*`]+|[*`]+$/g, '')
    let m
    if ((m = t.match(/^pode fechar:\s*(sim|n[ãa]o)\s*[—-]*\s*(.*)$/i))) s.push(/^s/i.test(m[1]) ? ['acabou', 'Tarefa finalizada'] : ['alerta', 'Ainda não terminou' + (m[2] ? ': ' + m[2] : '')])
    else if ((m = t.match(/^✅ MAIN:\s*(.+)$/))) s.push(['bom', 'Código salvo: ' + m[1].replace(/@\w+/g, '')])
    else if ((m = t.match(/^⏸ WORKTREE:\s*(.+)$/))) s.push(['alerta', 'Falta terminar: ' + m[1].split('—').pop().trim()])
    else if (/^⬜ MAIN:/.test(t)) return false
    else if (t === '/clear') s.push(['limpar'])
    else return true
    return false
  }).join('\n').trim()
  return [corpo, s]
}

const semCodigo = t => t.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '')
const pergunta = t => semCodigo(t).split('\n').some(l => /\?[\s*_)"”]*$/.test(l))
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const tempo = ms => (ms < 60000 ? Math.round(ms / 1000) + ' s' : ms < 3600000 ? Math.round(ms / 60000) + ' min' : (ms / 3600000).toFixed(1).replace('.', ',') + ' h')

const OLHOU = 4
const olhadas = g => g.filter(i => i.k === 'passo' && i.grupo === 'leitura' && /\.(png|jpe?g|gif|webp|svg)$/i.test(i.det) && !(resultados.get(i.id) || {}).erro)
function olhou(l, diz) {
  const fotos = l.slice(-OLHOU).flatMap(i => {
    if (!vistas.has(i.n)) { vistas.set(i.n, []); vs.postMessage({ tipo: 'ver', n: i.n, refs: [i.det] }) }
    return vistas.get(i.n).filter(x => x.tipo === 'img')
  })
  if (!fotos.length) return ''
  return `<div class="olhou">${fotos.map(x => `<button data-abre="${esc(x.arq)}" aria-label="O Claude olhou ${esc(x.nome)}. Abrir"><img loading="lazy" src="${esc(x.uri)}" alt="${esc(x.nome)}"></button>`).join('')}${l.length > OLHOU ? `<small>mais ${l.length - OLHOU}</small>` : ''}${diz ? AMPLIA : ''}</div>`
}

const mil1 = n => (n >= 1000 && n < 1e5 ? (n / 1000).toFixed(1).replace('.', ',').replace(',0', '') + 'k' : mil(n))
const relogio = t => { const s = Math.floor((Date.now() - t) / 1000); return !t || s < 3 ? '' : s < 60 ? s + ' s' : Math.floor(s / 60) + ' min' + (s < 600 ? ' ' + (s % 60) + ' s' : '') }
setInterval(() => { for (const e of document.querySelectorAll('time[data-desde]')) { const t = relogio(+e.dataset.desde); if (e.textContent !== t) e.textContent = t } }, 1000)
const CURTO = { 'Faz tudo sozinho': 'Sozinho', 'Edita sem perguntar': 'Edita', 'Pergunta antes': 'Pergunta', 'Só planeja': 'Planeja', 'Automático': 'Auto', 'Só o permitido': 'Permitido' }

function separa(t) {
  const ls = t.split('\n')
  let cod = false, ini = 0, par = 0, qp = -9, q = -1
  ls.forEach((l, i) => {
    if (/^\s*(```|~~~)/.test(l)) { cod = !cod; ini = i + 1; par++ }
    else if (cod) return
    else if (!l.trim()) { if (ini !== i) par++; ini = i + 1 }
    else if (!/^\s*#/.test(l) && pergunta(l)) { if (par - qp > 1) q = ini; qp = par }
  })
  return q < 0 ? [t, ''] : [ls.slice(0, q).join('\n').trim(), ls.slice(q).join('\n').trim()]
}

const COLADA = /^.*[\\/]craude[\\/]imagens[\\/]\S+$/gm
const LUGAR = /^(?:[A-Za-z]:[\\/]|~\/|\/|\.{1,2}\/)|\.(?:png|jpe?g|gif|webp|svg|pdf|html?|csv|xlsx?|docx?|pptx?|mp4|webm|mp3|wav|zip)$/i
function achadas(i) {
  if (!vistas.has(i.n)) {
    const t = i.txt.replace(/```[\s\S]*?```/g, '')
    const refs = [...t.matchAll(/`([^`\n]+)`|\]\(([^)\s]+)\)|((?:[A-Za-z]:\\|~\/|\/(?:home|mnt|tmp|Users|Volumes|private|var)\/)[^\s`"'<>()]+)/g)]
      .map(m => m[1] || m[2] || m[3]).concat(t.match(COLADA) || []).map(r => r.trim().replace(/[.,;:]+$/, '')).filter(r => LUGAR.test(r) && !/^https?:/.test(r))
    vistas.set(i.n, [])
    if (refs.length) vs.postMessage({ tipo: 'ver', n: i.n, refs: [...new Set(refs)].slice(0, 12) })
  }
  return vistas.get(i.n)
}
const AMPLIA = '<small class="amplia">passe o mouse para ampliar</small>'
function mostra(i) {
  const v = achadas(i)
  const fotos = v.filter(x => x.tipo === 'img' || x.tipo === 'html')
  const outros = v.filter(x => x.tipo !== 'img' && x.tipo !== 'html')
  return (fotos.length ? `<div class="fotos">${fotos.map((x, n) => x.tipo === 'html' ? `<button data-abre="${esc(x.arq)}"><span class="mini" data-mini="${esc(x.arq)}"></span><span>${esc(x.nome)}${n ? '' : AMPLIA}</span></button>` : `<button data-abre="${esc(x.arq)}"><img loading="lazy" src="${esc(x.uri)}" alt="${esc(x.nome)}"><span>${esc(x.nome)}${n ? '' : AMPLIA}</span></button>`).join('')}</div>` : '')
    + (outros.length ? `<div class="docs">${outros.map(x => `<button data-abre="${esc(x.arq)}">${x.tipo === 'pasta' ? 'Abrir a pasta' : 'Abrir'} <b>${esc(x.nome)}</b>${x.mais ? ` · mais ${plural(x.mais, 'imagem', 'imagens')}` : ''}</button>`).join('')}</div>` : '')
}

const semAnexo = t => t.replace(/\[Image #\d+\]\s*/g, '').replace(COLADA, '').trim()

const DITO = 240
function dito(txt, k) {
  const t = semAnexo(txt)
  const longo = t.length > DITO || t.split('\n').length > 4
  const aberto = abertos.get(k)
  return (t ? `<div${longo && !aberto ? ' class="curto"' : ''}>${esc(t)}</div>` : '') + (longo ? vira(k) : '')
}
const vira = k => `<button class="vira" data-vira="${k}" aria-expanded="${!!abertos.get(k)}">${abertos.get(k) ? 'mostrar menos' : 'mostrar tudo'}</button>`
function rodou(i) {
  const r = resultados.get(i.id), k = 'c' + i.n
  const longo = r && (r.saida.length > 480 || r.saida.split('\n').length > 6)
  return `<div class="voce rodou"><strong>Você rodou</strong><code>${esc(i.txt)}</code>${r ? (r.saida ? `<pre${longo && !abertos.get(k) ? ' class="curto"' : ''}>${esc(r.saida)}</pre>` : '<small>não escreveu nada</small>') : ''}${longo ? vira(k) : ''}</div>`
}
const RELOGIO = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M8 5v3.200l2 1.300"/></svg>'
const espera = m => `<div class="voce espera"><strong>Você</strong>${dito(m.txt, 'q' + m.id) || '<div>Imagem</div>'}<small>${m.na === 'roda' ? 'rodando' : m.na === 'abre' ? 'abrindo o Claude' : 'enviando'}</small></div>`
function naFila(l) {
  return `<div class="fila"><p>${RELOGIO}Na fila <small>${info.antes && info.antes.pergunta ? 'ele parou numa pergunta' : (info.status === 'fora' && !info.chega) || l.some(m => m.depois) || l.every(m => /^\/[^\s/]+(\s|$)/.test(m.txt)) ? 'vai quando ele terminar' : 'ele lê na próxima pausa'}</small></p><ul>${l.map(m => `<li>${dito(m.txt, 'q' + m.id) || '<div>Imagem</div>'}${m.cancela ? `<button data-cancela="${esc(m.id)}" title="O texto volta para a caixa" aria-label="Cancelar: ${esc(m.txt.slice(0, 60))}">Cancelar</button>` : ''}</li>`).join('')}</ul></div>`
}
function voce(i) {
  const v = achadas(i)
  const juntos = v.map(x => (x.tipo === 'img' ? `<button data-abre="${esc(x.arq)}" aria-label="Abrir ${esc(x.nome)}"><img loading="lazy" src="${esc(x.uri)}" alt="${esc(x.nome)}"></button>` : `<button class="arq" data-abre="${esc(x.arq)}" title="Abrir">${esc(x.nome)}</button>`)).join('')
  return `<div class="voce">${botaoVoltar(i)}<strong>Você</strong>${dito(i.txt, 'v' + i.n)}${juntos ? `<div class="juntos">${juntos}</div>` : ''}${i.imgs && !v.length ? `<small>${plural(i.imgs, 'imagem junto', 'imagens junto')}</small>` : ''}</div>`
}

const PEDE_SIM = /^(e |então |agora )?(eu )?(já )?(posso|podemos|pode ser|quer|queres|deseja|devo|vamos|sigo|continuo|começo|faço|publico|mando|aplico|confirma|aprova|autoriza|libera|fechado|combinado|tudo bem|tudo certo|ok)(?![\p{L}])/iu
function querSim(t) {
  const l = t.replace(/[*_`>]/g, '').replace(/\s+/g, ' ').match(/[^.!?:]+\?/g) || []
  const p = (l[0] || '').trim().replace(/^.*,\s*(?=(posso|quer|devo)\s)/i, '')
  return l.length === 1 && PEDE_SIM.test(p) && !/ ou |(^|\s)(qual|quais|como|quando|onde|quanto|quantos|quem|que horas|o que|por qu[eê])(\s|\?)/i.test(p)
}

const pedeAlgo = i => i.k === 'voce' || i.k === 'casca'
const outraVez = v => (itens.find(i => i.n > v && pedeAlgo(i)) || {}).n
const pensaram = v => { const ate = outraVez(v); return itens.reduce((s, i) => (i.n > v && !(i.n >= ate) ? s + (i.pz || 0) : s), ate === undefined ? info.pensou || 0 : 0) }
const pensouDe = (v, n = pensaram(v)) => (n ? `<button type="button" class="pz" data-pensou="${v}" aria-keyshortcuts="v">${obra.OUTRO}pensou${n > 1 ? ` ${n} vezes` : ''}</button>` : '')
const quanto = (g, l = [], t = 0, v) => `<div class="pedido" title="O que ele fez, o tempo e os tokens que escreveu desde a mensagem anterior">${l.length > 3 ? `<span class="fez">${obra.resumo(l)}${pensouDe(v)}</span>` : ''}${t ? `<time>${obra.hora(t)}</time>` : ''}${g.ms >= 1000 ? `<time>${tempo(g.ms)}</time>` : ''}<span><b>${mil1(g.tokens)}</b> tokens</span></div>`
function resposta(i, final, vez, pago, l) {
  const [corpo, s] = selos(i.txt)
  const [le, perg] = final ? separa(corpo) : [corpo, '']
  const acabou = vez && !perg && s.some(x => x[0] === 'acabou') && !s.some(x => x[0] === 'alerta')
  const LIMPA = '<span class="selo bom pode">Tarefa finalizada: já pode limpar e poupar tokens</span><button class="limpa" data-manda="/clear" title="O próximo assunto começa leve: sai mais rápido e gasta menos. Esta conversa fica guardada em Últimas conversas.">Limpar</button>'
  const tags = s.map(([c, t]) => (acabou && c === 'acabou' ? LIMPA : c === 'limpar' ? (acabou ? '' : '<button data-manda="/clear">Limpar a conversa</button>') : `<span class="selo ${c === 'acabou' ? 'bom' : c}">${esc(t)}</span>`)).join('')
  const custo = pago ? quanto(pago, l, i.t, (itens.findLast(x => x.n < i.n && pedeAlgo(x)) || { n: -1 }).n) : ''
  return (le ? `<article class="ler${final ? '' : ' meio-t'}">${md(le)}${custo}</article>` : '') + mostra(i)
    + (perg ? `<section class="ler quer"><strong class="rot">Pergunta para você</strong>${md(perg)}${vez && querSim(perg) ? '<div class="ops"><button class="cheio" data-manda="Sim, pode seguir.">Sim, pode seguir</button></div>' : ''}${le ? '' : custo}</section>` : le ? '' : custo)
    + (final || tags ? `<div class="fim">${tags}<button class="ic" data-copia-md="${i.n}" aria-label="Copiar a resposta" title="Copiar a resposta">${COPIA}</button>${final ? voz.botao(i) : ''}</div>` : '')
}

const prontos = new Map()
function guarda1(k, sinal, faz) {
  const g = prontos.get(k)
  if (g && g.sinal === sinal) return g.h
  const h = faz()
  prontos.set(k, { sinal, h })
  return h
}
const vistasDe = i => (vistas.has(i.n) ? vistas.get(i.n).length : -1)

function pedido(p) {
  const term = '<button data-terminal>Ver no terminal</button>'
  const op = (n, t, cls) => `<button class="${cls}" data-id="${esc(p.id)}" data-op="${n}">${t}</button>`
  if (p.tipo === 'terminal') return `<section class="ler quer"><strong class="rot">O Claude espera você</strong><p>A pergunta está no terminal.</p><div class="ops">${term}</div></section>`
  return { permissao: cartaoPermissao, pergunta: cartaoPergunta, plano: cartaoPlano }[p.tipo](p, op, term)
}

function blocos() {
  const out = []
  let g = []
  const ocupado = info.status === 'busy' || info.status === 'waiting'
  const ultimaFala = new Set()
  let ult
  let corte = -1
  let vez = -1
  const gastos = new Map()
  const passos = new Map()
  const respostas = new Map()
  for (const i of itens) {
    if (i.antes && vez >= 0) gastos.set(vez, i.antes)
    if (i.gastou && vez >= 0) gastos.set(vez, i.gastou)
    if (pedeAlgo(i)) vez = i.n
    if (i.k === 'voce' && !i.meio) corte = i.n
    if (i.k === 'fim' || (['voce', 'fundo'].includes(i.k) && !i.meio)) { if (ult) ultimaFala.add(ult.n); ult = undefined }
    else if (i.k === 'fala') ult = i
    else if (i.k === 'passo') ult = undefined
  }
  const fecha = () => {
    if (g.length) out.push({ l: g, nova: g[0].n > corte, vez })
    g = []
  }
  if (ult && !ocupado) ultimaFala.add(ult.n)
  if (ocupado) gastos.delete(vez)
  vez = -1
  for (const i of itens) {
    if (pedeAlgo(i)) vez = i.n
    if (i.k === 'passo') passos.set(vez, [...(passos.get(vez) || []), i])
    if (ultimaFala.has(i.n) && gastos.has(vez) && !i.local) respostas.set(vez, i.n)
  }
  vez = -1
  const derradeiro = ocupado || planoDito || (info.fila || []).length ? null : itens.filter(i => i.k !== 'fim' && i.k !== 'res').at(-1)
  let novo = info.visto !== undefined && info.visto !== lido
  for (const i of itens) {
    if (novo && i.n > info.visto && i.k !== 'fim') {
      novo = false
      fecha()
      out.push(['novo', '<div class="novo">Novo desde a última vez que você olhou</div>'])
    }
    const curta = i.k === 'fala' && !i.mostra && !ultimaFala.has(i.n) && i.txt.length < LONGA && !/^\s*(\||#|```)/m.test(i.txt)
    if (i.plano) { fecha(); out.push(...blocosPlano(i)) }
    else if (i.k === 'passo' || i.k === 'fundo' || curta) { g.push(i); continue }
    if (i.k === 'fim' || i.k === 'res') continue
    fecha()
    if (pedeAlgo(i)) vez = i.n
    if (i.k === 'voce') out.push(['v' + i.n, guarda1('v' + i.n, vistasDe(i) + '|' + abertos.get('v' + i.n), () => voce(i))], ...(voltando && voltando.n === i.n ? [['desfaz', cartaoVoltar(i)]] : []))
    const pago = respostas.get(vez) === i.n && gastos.get(vez)
    if (i.k === 'fala') out.push(['f' + i.n, guarda1('f' + i.n, [ultimaFala.has(i.n), i === derradeiro, vistasDe(i), pago && pago.tokens, pago && (passos.get(vez) || []).length].join('|'), () => resposta(i, ultimaFala.has(i.n), i === derradeiro, pago, passos.get(vez)))])
    else if (i.k === 'erro' && info.barrado && info.barrado.n === i.n) out.push(['e' + i.n, noLimite(info.barrado)])
    else if (i.k === 'erro' && LIMITE.test(i.txt)) out.push(['e' + i.n, '<div class="aviso">Parou aqui: o limite da conta tinha acabado</div>'])
    else if (i.k === 'erro') out.push(['e' + i.n, `<article class="ler erro"${conhece(i.txt) ? ` title="${esc(i.txt)}"` : ''}><strong class="rot">Parou por um erro</strong><p>${explica(i.txt)}</p>${!itens.some(x => x.n > i.n && (x.k === 'voce' || x.k === 'fala')) && /^O login desta/.test(explica(i.txt)) ? '<div class="ops"><button data-diz="entra" class="cheio">Entrar de novo</button></div>' : ''}${conhece(i.txt) ? '' : `<p class="orig">${linha(i.txt)}</p>`}</article>`])
    else if (i.k === 'casca') out.push(['c' + i.n, guarda1('c' + i.n, resultados.has(i.id) + '|' + abertos.get('c' + i.n), () => rodou(i))])
    else if (i.k === 'aviso') out.push(['a' + i.n, `<div class="aviso${i.barrou ? ' barrou' : ''}">${esc(i.txt)}</div>`])
  }
  if (info.resumindo) fecha(), out.push(['resumo', obra.PENSA('Resumindo a conversa…')])
  else if (info.status === 'busy' && !g.some(i => i.k === 'passo' && !resultados.has(i.id))) fecha(), out.push(['opensa', obra.PENSA('Pensando', pensaram(vez) ? vez : undefined)])
  fecha()
  for (const [v, g] of gastos) {
    if (respostas.has(v)) continue
    const n = out.findLastIndex(b => b.l && b.vez === v)
    if (n >= 0) out.splice(n + 1, 0, ['pago' + v, quanto(g, passos.get(v), 0, v)])
  }
  if (info.voltou) out.push(['recado', `<div class="aviso">${esc(info.voltou)}</div>`])
  if (info.dito) out.push(['dito', `<div class="aviso dito" role="status">${esc(info.dito.txt)}${info.dito.ops.length ? `<div class="ops">${info.dito.ops.map((o, n) => `<button data-escolhe="${n}" data-n="${info.dito.n}"${!n && [2, 3].includes(info.dito.ops.length) ? ' class="cheio"' : ''}>${esc(o.nome)}</button>`).join('')}</div>` : ''}</div>`])
  const r = info.repo
  if (r && r.txt) out.push(['repo', `<div class="aviso dito${r.alerta ? ' olhe' : ''}" role="status"${r.dica === r.txt ? '' : ` title="${esc(r.dica)}"`}>${esc(r.txt)}${r.ops.length ? `<div class="ops">${r.ops.map((o, n) => `<button data-repo="${n}"${n ? '' : ' class="cheio"'}>${esc(o)}</button>`).join('')}</div>` : ''}</div>`])
  const feitos1 = (passos.get(vez) || []).filter(i => resultados.has(i.id))
  const p = info.resumindo ? { desde: info.resumindo } : info.status === 'busy' && info.pedido
  if (p && (p.tokens || p.desde)) out.push(['pedido', `<div class="pedido" title="Tempo e tokens escritos pelo Claude neste pedido. O número sobe quando ele fecha cada resposta">${feitos1.length > 1 ? `<span class="fez">${obra.resumo(feitos1)}${pensouDe(vez)}</span>` : ''}<time data-desde="${p.desde}">${relogio(p.desde)}</time>${p.tokens ? `<span><b>${mil1(p.tokens)}</b> tokens</span>` : ''}</div>`])
  if (info.pede) out.push(['pede', pedido(info.pede)])
  const parada = (info.fila || []).filter(m => m.na === 'fila')
  for (const m of info.fila || []) if (m.na !== 'fila') out.push(['q' + m.id, espera(m)])
  if (planoDito) out.push(['qp', espera({ id: 'p', txt: planoDito.txt, na: 'vai' })])
  if (parada.length) out.push(['fila', naFila(parada)])
  return obra.arruma(out)
}

const LOGIN = /log ?in|authenticat|\b401\b|oauth/i
const ERROS = [
  [/temporarily limiting|\b429\b|rate.?limit_error/i, 'O Claude está recebendo pedidos demais agora. Espere um minuto e mande de novo.'],
  [/overloaded|\b529\b/i, 'O Claude está sobrecarregado agora. Espere um minuto e mande de novo.'],
  [/subscription|billing|past due|credit balance/i, 'O plano desta conta acabou ou há um pagamento pendente. Confira em claude.ai/settings/billing.'],
  [/another Claude Code process is refreshing/i, 'O login está sendo renovado por outra conversa. Espere um minuto e mande de novo.'],
  [LOGIN, 'O login desta conta acabou. Entre de novo e mande a mensagem outra vez.'],
  [/prompt is too long|context.*(limit|window)/i, 'A conversa ficou cheia. Mande /compact para resumir ou /clear para limpar.'],
  [/network|connect|timed? ?out|ECONN|\b50[0234]\b/i, 'A ligação com o Claude caiu. Mande de novo em um minuto.'],
  [/compact(ion|ing)/i,'O resumo não deu certo. A conversa continua inteira: mande /compact de novo.'],
]
const ACABOU = { cinco: 'O limite de 5 horas acabou', semana: 'O limite da semana acabou', gasto: 'O limite de gasto acabou', conta: 'O limite desta conta acabou' }
function noLimite(b) {
  if (!COMPLETA) b = { ...b, outra: null }
  const volta = b.volta && `Volta ${hora(b.volta).replace('hoje ', 'hoje às ').replace(/^(\S+) (\d)/, '$1 às $2')}`
  const bt = (tipo, t, cheio, sobre) => `<button data-diz="${tipo}"${cheio ? ' class="cheio"' : ''}${sobre ? ` title="${esc(sobre)}"` : ''}>${t}</button>`
  const outra = b.outra && !b.voltou && bt('conta', `Continuar na conta ${esc(b.outra.nome)}`, !b.sozinho && !b.agenda && !b.modelo, `Essa conta usou ${b.outra.pct}% da semana. O Claude relê a conversa inteira lá${info.ctx ? ` (${mil(info.ctx)})` : ''}.`)
  const frase = b.voltou ? 'O limite já voltou. Pode continuar.'
    : b.sozinho ? `${volta}. O Claude continua sozinho nessa hora: deixe esta conversa aberta.`
    : b.agenda ? `${volta}. O Claude continua nessa hora: deixe esta conversa aberta.`
    : b.tipo === 'modelo' ? `Para seguir agora, escolha outro modelo embaixo do texto.${volta ? ` ${volta}.` : ''}`
    : b.tipo === 'gasto' ? 'Aumente o limite de gasto na sua conta do Claude para seguir.'
    : volta ? `${volta}.` : 'Espere ele voltar.'
  const ops = [
    b.voltou && bt('segue', 'Continuar', true),
    outra,
    volta && !b.voltou && !b.sozinho && bt('agenda', b.agenda ? 'Não continuar sozinho' : 'Continuar nessa hora', !b.outra && !b.agenda),
  ].filter(Boolean).join('')
  return `<article class="ler quer"><strong class="rot">${b.modelo ? `O limite do ${esc(b.modelo)} acabou` : ACABOU[b.tipo]}</strong><p>${frase}</p>${info.status === 'fora' || !ops ? '' : `<div class="ops">${ops}</div>`}</article>`
}
const LIMITE = /hit your .*(limit|budget)|usage limit reached/i

const conhece = t => ERROS.find(([r]) => r.test(t))
const explica = t => (conhece(t) || [0, 'O Claude parou no meio. Mande a mensagem de novo.'])[1]

let lendo = false
let folga = 0
const falta = () => { const r = $('rola'); return r.scrollHeight - r.scrollTop - r.clientHeight }
const noFimDaTela = () => !lendo && falta() < 60
const poeFolga = n => { folga = Math.max(0, Math.ceil(n)); $('lista').style.paddingBottom = folga ? folga + 'px' : '' }
const vaiAoFim = () => { lendo = false; poeFolga(0); $('rola').scrollTop = $('rola').scrollHeight }
function semMexer(acha, abre, faz) {
  const r = $('rola'), era = acha(), y = era.getBoundingClientRect().top, foco = document.activeElement === era
  faz()
  const e = acha()
  if (!e) return
  if (foco) e.focus({ preventScroll: true })
  const saiu = () => e.getBoundingClientRect().top - y
  r.scrollTop += saiu()
  if (saiu() > 0.5) { poeFolga(folga + saiu()); r.scrollTop += saiu() }
  lendo = abre && falta() > 2
  $('desce').hidden = falta() - folga < 60
}

const nos = new Map()
function desenha(forca, parada) {
  const lista = $('lista')
  if (forca) lendo = false, poeFolga(0)
  const noFim = forca || (!parada && noFimDaTela()), alta = folga && lista.offsetHeight
  const bs = blocos()
  const quer = new Set(bs.map(b => b[0]))
  for (const [k, n] of nos) if (!quer.has(k)) { n.el.remove(); nos.delete(k) }
  let antes = null
  for (const [k, h] of bs) {
    let n = nos.get(k)
    if (!n) {
      n = { el: document.createElement('div') }
      n.el.className = 'bl b' + k[0]
      nos.set(k, n)
    }
    if (n.h !== h) {
      const poe = () => (n.el.innerHTML = n.h = h)
      k === 'pede' ? pergCampo(n.el, poe) : poe()
      if (/ data-(mini|auto)/.test(h)) for (const x of n.el.querySelectorAll('[data-mini], [data-auto]')) olho.observe(x)
    }
    const lugar = antes ? antes.nextSibling : lista.firstChild
    if (lugar !== n.el) lista.insertBefore(n.el, lugar)
    antes = n.el
  }
  obra.pinta()
  $('vazio').hidden = bs.some(b => b[0] !== 'repo')
  $('antes').hidden = !info.temAntes && !info.cortada
  $('antes').disabled = !info.temAntes
  $('antes').textContent = info.temAntes ? 'Ver mensagens anteriores' : 'O começo desta conversa é grande demais para mostrar aqui'
  if (folga && lista.offsetHeight > alta) poeFolga(folga - (lista.offsetHeight - alta))
  if (noFim) $('rola').scrollTop = $('rola').scrollHeight
  if (!parada) $('desce').hidden = noFim || falta() - folga < 60
  cuidaDoPlano(noFim)
}

function cabeca() {
  const s = info.status
  document.body.classList.toggle('livre', s === 'idle' || s === 'parada')
  $('nome').textContent = $('nome').title = info.nome || 'Nova conversa'
  const [cls, t] =
    s === 'busy' ? ['indo', 'Trabalhando']
      : s === 'waiting' ? ['alerta', 'Esperando você']
      : s === 'abrindo' ? info.estreia ? ['alerta', 'Esperando você'] : ['indo', 'Abrindo o Claude']
        : s === 'fora' ? info.chega ? ['indo', 'Trabalhando'] : info.antes && info.antes.pergunta ? ['alerta', 'Parou numa pergunta'] : info.solta ? ['indo', 'Terminando o trabalho de antes'] : ['alerta', 'Em outro lugar']
          : ['bom', 'Sua vez']
  const [palavra, fundo] = $('estado').children
  palavra.textContent = t
  fundo.hidden = s !== 'shell'
  $('estado').className = cls
  $('estado').title = t + (fundo.hidden ? '' : fundo.textContent)
  $('parar').hidden = s !== 'busy' && s !== 'waiting'
  $('txt').disabled = $('enviar').disabled = s === 'fora' && !info.solta
  const fora = s === 'fora'
  const fechou = s === 'parada' && info.fechou
  $('trava').hidden = info.chega || (!info.trava && !info.cego && !fora && !fechou)
  $('verTrava').hidden = fechou === 'fim'
  $('verTrava').textContent = fechou ? 'Continuar de onde parou' : fora ? info.solta ? 'Parar e continuar aqui' : 'Continuar aqui' : 'Ver terminal'
  $('porque').innerHTML = fechou === 'saiu' ? 'O Claude parou no meio do trabalho.' : fechou ? `Você fechou o terminal desta conversa${fechou === 'meio' ? ' e o Claude parou no meio' : '. Escreva e ele abre de novo'}.` : fora ? (info.solta ? deAntes(info.antes || {}) : 'Esta conversa está aberta em outra janela ou no terminal.') : info.cego ? 'O Claude respondeu, mas esta versão dele escreve de um jeito que o CRAUDE ainda não lê. A resposta está no terminal.' : info.estreia ? 'É a primeira vez que o Claude abre aqui. Clique em Ver terminal, responda o que ele pergunta e entre na sua conta.' : 'O Claude pode estar esperando uma escolha no terminal.'
  pintaBarra()
}
const deAntes = a => a.pergunta ? 'O Claude parou numa pergunta que não dá mais para responder. Use “Parar e continuar aqui”.' : a.marcado ? 'O Claude marcou de continuar sozinho mais tarde. O que você escrever espera ele acabar. Para não esperar, use “Parar e continuar aqui”.' : `${a.fundo ? 'Algo ainda roda ao fundo' : 'Ainda trabalha'}${a.desde ? `, há <time data-desde="${a.desde}">${relogio(a.desde) || 'pouco'}</time>` : ''}${a.ajudantes ? `, com ${a.ajudantes > 1 ? a.ajudantes + ' ajudantes' : '1 ajudante'}` : ''}. Escreva: vai em seguida.`

const COPIA = '<svg viewBox="0 0 16 16"><rect x="5.5" y="5.5" width="7.5" height="8" rx="1.5"/><path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4.5A1.5 1.5 0 0 0 3 4v5A1.5 1.5 0 0 0 4.5 10.5h1"/></svg>'
let gasto = null
const mil = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'M' : n >= 1000 ? Math.round(n / 1000) + 'k' : String(Math.round(n)))
const por = v => (v > 0 && v < 1 ? v.toFixed(1).replace('.', ',') : Math.round(v)) + '%'
const nivel = (v, a, g) => (v >= g ? 'grave' : v >= a ? 'alerta' : 'bom')
function hora(t) {
  const d = new Date((t + 30) * 1000)
  const hm = d.getHours() + 'h' + (d.getMinutes() ? String(d.getMinutes()).padStart(2, '0') : '')
  return (new Date().toDateString() === d.toDateString() ? 'hoje ' : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] + ' ') + hm
}

function conta(c) {
  const l = c && c.limite
  if (!l || c.semLimite) return {}
  const so = c.cor || c.tom ? '' : 'limite '
  const quando = t => hora(t).replace('hoje ', '')
  const cheio = (t, qual) => ({ cls: 'grave', diz: `${so}cheio${t ? ` até ${quando(t)}` : ''}`, curto: `${so}cheio`, frase: `O limite ${qual} desta conta acabou.` })
  const zera = l.zera ? ` Zera ${hora(l.zera)}.` : ''
  if (l.fora) return { cls: 'alerta', diz: 'conta bloqueada', curto: 'bloqueada', frase: 'A Anthropic está recusando o login desta conta. Confira o plano e o e-mail dela.' }
  if (l.pct >= 100) return cheio(l.zera, 'da semana')
  if (c.cinco && c.cinco.pct >= 100) return cheio(c.cinco.zera, 'de 5 horas')
  if (c.acaba) return { cls: 'alerta', diz: `${so}acaba ${quando(c.acaba)}`, curto: so + quando(c.acaba).replace(/h\d+$/, 'h'), frase: `Nesse ritmo o limite da semana acaba ${hora(c.acaba)}.${zera}` }
  return l.pct >= 95 ? { cls: 'grave', diz: `${so}quase no fim`, curto: `${so}no fim`, frase: `Esta conta já usou ${por(l.pct)} da semana.${zera}` } : {}
}

const SETA = '<svg class="seta" viewBox="0 0 16 16"><path d="m5 6.5 3 3 3-3"/></svg>'
const parado = matchMedia('(prefers-reduced-motion: reduce)')
const contando = new WeakMap()
function conta1(el, ate, escreve) {
  const de = contando.has(el) ? contando.get(el).v : ate
  if (contando.has(el)) cancelAnimationFrame(contando.get(el).id)
  const o = { v: de }
  contando.set(el, o)
  const t0 = performance.now()
  const anda = t => {
    const x = parado.matches || de === ate ? 1 : Math.min(1, Math.max(0, (t - t0) / 600))
    o.v = de + (ate - de) * (1 - (1 - x) ** 3)
    el.textContent = escreve(o.v)
    if (x < 1) o.id = requestAnimationFrame(anda)
  }
  anda(t0)
}
function pintaGasto() {
  const g = gasto, c = g.conta || {}, x = $('medida'), [diz1, tanque] = x.children, [tem, de] = $('contexto').children
  document.body.classList.toggle('daltonico', !!g.daltonico)
  const mem = g.teto ? Math.min(100, (100 * g.ctx) / g.teto) : 0
  x.hidden = false
  x.className = nivel(mem, 60, 85) + (mem >= 90 ? ' cheio' : '')
  tanque.hidden = !g.teto
  tanque.firstChild.style.transform = `scaleX(${mem / 100})`
  conta1(tem, g.ctx, mil)
  de.textContent = g.teto ? ` de ${mil(g.teto)}` : ''
  diz1.textContent = mem >= 90 ? 'Quase cheio' : 'Contexto'
  x.title = g.teto ? `Contexto ${por(mem)} cheio. Quando enche, o Claude resume a conversa sozinho.` : ''
  const v = $('custo'), q1 = g.custo
  v.hidden = !q1
  v.textContent = q1 ? q1.total : ''
  v.title = q1 ? `Gasto até aqui, pelo preço de tabela${q1.ajudantes ? `: conversa ${q1.eu}, ajudantes ${q1.ajudantes}` : ''}. No plano mensal você não paga isso. ${q1.dolar}` : ''
  $('ritmo').hidden = !(g.min >= 1)
  conta1($('ritmo'), g.min, v => mil(v) + '/min')
  $('topo').style.setProperty('--k', c.cor || c.tom || 'transparent')
  const p = $('placa'), a = $('aviso'), { cls = '', diz = '', curto = '', frase } = conta(c)
  p.hidden = !(c.cor || c.tom)
  const q = !c.semLimite && c.limite && !c.limite.fora && c.limite, f = $('cota'), s = c.saldo
  f.hidden = !q && !s
  if (s) {
    f.className = `saldo ${s.nivel || (s.fim && 'grave') || ''}`
    f.lastElementChild.textContent = s.diz || s.curto
    f.title = s.dica ? `${s.dica}. ${s.gasto[0].toUpperCase() + s.gasto.slice(1)}.` : 'O DeepSeek recusou a chave desta conta. Troque nos três pontos dela, no painel.'
  }
  if (q) {
    f.className = c.acaba && q.pct < 85 ? 'alerta' : nivel(q.pct, 60, 85)
    f.style.setProperty('--p', Math.min(100, Math.max(q.pct && 8, q.pct)) + '%')
    f.lastElementChild.textContent = por(q.pct)
    f.title = `Cota da semana desta conta: ${por(q.pct)} usados.${q.zera ? ` Zera ${hora(q.zera)}.` : ''}${c.cinco ? ` Limite de 5 horas: ${por(c.cinco.pct)}, zera ${hora(c.cinco.zera)}.` : ''}`
  }
  p.title = c.nome || ''
  a.hidden = !diz
  a.className = cls
  a.title = diz && frase + (c.limite.idade_min > 30 ? ` Medido há ${c.limite.idade_min} min.` : '')
  ;[c.nome, c.letra, diz, curto].forEach((t, i) => ([...p.children, ...a.children][i].textContent = t || ''))
  cabe()
}

const FORMAS = ['', 'breve', 'letra', 'letra breve', 'letra breve curto', 'letra breve curto so', 'letra breve mudo']
const NOME_PX = 110
let coube = ''
function cabe() {
  const q = $('quem'), p = $('placa'), n = $('nome')
  const agora = [q.clientWidth, p.hidden, $('estado').className, $('estado').title, q.textContent].join()
  if (agora === coube) return
  coube = agora
  FORMAS.some(f => ((q.className = f), q.scrollWidth <= q.clientWidth && p.scrollWidth <= p.clientWidth && n.clientWidth >= Math.min(n.scrollWidth, NOME_PX)))
}
new ResizeObserver(cabe).observe($('quem'))

const APERTOS = ['', 'curto', 'curto raio', 'curto raio sob', 'curto raio mudo', 'curto raio mudo justo', 'curto raio mudo justo sinal']
let coubeBarra = ''
function aperta() {
  const b = $('barra'), p = $('parar'), some = p.hidden
  const agora = [b.clientWidth, b.textContent, $('esforco').className, $('ultra').hidden, $('ultra').getAttribute('aria-pressed')].join()
  if (agora === coubeBarra) return
  coubeBarra = agora
  p.hidden = false
  APERTOS.some(f => ((b.className = f), b.scrollWidth <= b.clientWidth))
  p.hidden = some
}
new ResizeObserver(aperta).observe($('barra'))

const NIVEIS = [['low', 'Baixo', 'responde rápido e gasta menos'], ['medium', 'Médio', 'equilíbrio'], ['high', 'Alto', 'pensa bem antes de responder'], ['xhigh', 'Muito alto', 'pensa bastante e gasta mais'], ['max', 'Máximo', 'pensa tudo o que dá, gasta bem mais']]
const MODOS = [
  ['bypassPermissions', 'Faz tudo sozinho', 'Não pergunta nada'], ['auto', 'Automático', 'Só pergunta no que é arriscado'], ['acceptEdits', 'Edita sem perguntar', 'Pergunta antes de rodar comandos'],
  ['default', 'Pergunta antes', 'Pede sua permissão para mexer'], ['plan', 'Só planeja', 'Lê e propõe, não mexe em nada'],
]
let lista = null
let menuDe = null
const vezes = v => (!v || v === 1 ? '' : v < 0.1 ? 'gasta quase nada' : v === 0.5 ? 'gasta metade do Opus' : v === 2 ? 'gasta o dobro do Opus' : `gasta ${v.toFixed(1).replace('.', ',')}x o Opus`)

function pintaBarra() {
  const a = info.ajuste || {}
  const s = info.status
  $('modelo').hidden = false
  $('modelo').firstElementChild.textContent = a.nome || 'Modelo'
  const n = NIVEIS.findIndex(x => x[0] === a.esforco)
  const teto = NIVEIS.findIndex(x => x[0] === a.teto)
  const sem = a.esforco === ''
  const maximo = a.esforco === 'max' && !sem
  $('esforco').className = sem ? 'sem' : maximo ? 'max' : ''
  $('esforco').title = sem ? 'Este modelo não usa esforço' : ''
  $('esforco').innerHTML = NIVEIS.map(([id, nome, sobre], i) => `<button type="button" role="radio" aria-checked="${i === n}" class="${i <= n ? 'on' : ''}" data-esforco="${id}" title="${teto > -1 && i > teto ? `${nome}: esta conta tem teto em ${NIVEIS[teto][1].toLowerCase()} (maxEffortLevel nas configurações dela)` : `Esforço ${nome.toLowerCase()}: ${sobre}`}" aria-label="${nome}"${sem ? ' disabled' : teto > -1 && i > teto ? ' aria-disabled="true"' : ''}><i style="--h:${4 + i * 2.5}px"></i></button>`).join('') + `<span>${n < 0 ? '' : NIVEIS[n][1]}</span>`
  const m = MODOS.find(x => x[0] === a.modo) || [, a.modo === 'dontAsk' ? 'Só o permitido' : 'Permissões']
  $('modo').innerHTML = `<span class="inteiro">${esc(m[1])}</span><span class="curto">${esc(CURTO[m[1]] || m[1])}</span><svg viewBox="0 0 16 16"><path d="M8 1.9 13 3.7v3.9c0 3-2 5.3-5 6.5-3-1.2-5-3.5-5-6.5V3.7z"/></svg>`
  $('modo').title = `${m[1]}: o que ele pode fazer sem perguntar`
  $('ultra').hidden = !!info.velha
  $('ultra').setAttribute('aria-pressed', !!a.ultra)
  $('ultra').title = a.ultra ? 'Ultracode ligado: capricha ao máximo em toda tarefa e gasta bem mais. Clique para desligar' : 'Ligar o ultracode: capricha ao máximo em toda tarefa e gasta bem mais. Só nesta conversa'
  $('celular').classList.toggle('on', !!info.celular)
  for (const id of ['modelo', 'modo', 'celular', 'acoes', 'ultra', 'contexto']) $(id).disabled = s === 'fora'
  $('form').classList.toggle('ultra', !!a.ultra)
  $('form').classList.toggle('max', maximo)
  $('form').classList.toggle('ds', !!info.deepseek)
  aperta()
  const ligados = [info.deepseek && 'ds', a.ultra && 'ultra', maximo && 'max'].filter(Boolean).join()
  if (guarda.fechou && guarda.fechou !== ligados) salva({ fechou: '' })
  const aberto = guarda.fechou !== ligados, avisa = aberto && !(gasto && gasto.calado)
  const diz = voz.diz()
  $('dica').title = diz ? '' : info.fria ? 'O Claude já esqueceu o que tinha lido. Para continuar aqui ele lê a conversa toda de novo, e isso pesa no limite.' : a.ultra ? 'A Anthropic só diz que gasta bem mais, sem dar número. A faixa vem de testes publicados na internet.' : ''
  const fria = diz || (info.fria && !a.espera ? `Parada há ${info.fria}: a próxima mensagem relê ${mil(info.ctx)}. <button type="button" data-diz="nova">Começar uma nova</button>` : '')
  $('dica').classList.toggle('fria', !!fria)
  if (fria) { if ($('dica').dataset.tem !== fria) $('dica').innerHTML = $('dica').dataset.tem = fria }
  else delete $('dica').dataset.tem, $('dica').innerHTML = [aberto && info.deepseek && '<span class="ds" title="Suas mensagens e os arquivos que ele abre vão para a empresa DeepSeek, que guarda os dados na China. Evite senhas, documentos e dados de clientes.">Cuidado: o DeepSeek é uma IA chinesa, tudo o que ele lê vai para a China</span>', avisa && a.ultra && `<span class="ultra">Ultracode ${info.semAgentes ? 'gasta mais, sem ajudantes nesta conta' : 'gasta 2 a 4x mais'}</span>`, avisa && maximo && '<span class="max">Máximo gasta bem mais</span>', travou && teto > -1 && `<span>Máximo travado: esta conta vai até ${NIVEIS[teto][1].toLowerCase()}</span>`, !a.espera ? '' : `<span>${n > -1 && a.vai ? NIVEIS[n][1] + ': ' : ''}${['idle', 'abrindo'].includes(s) ? 'trocando…' : s === 'shell' ? 'a troca vale quando terminar o que roda ao fundo' : 'a troca vale assim que ele terminar'}</span>`].filter(Boolean).join('') + (avisa && (a.ultra || maximo) ? '<button type="button" data-cala="nunca" title="Volta pelo lápis do painel">Não avisar mais</button>' : '') + (aberto && info.deepseek || avisa && ligados ? '<button type="button" data-cala="fecha" aria-label="Fechar o aviso" title="Fechar"><svg viewBox="0 0 16 16"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg></button>' : '')
}

const item = (dado, nome, sobre, lado, certo) => `<button type="button" ${dado}${certo === undefined ? '' : ` role="menuitemradio" aria-checked="${certo}"`}><span>${esc(nome)}</span>${lado ? `<em>${esc(lado)}</em>` : ''}${sobre ? `<small>${esc(sobre)}</small>` : ''}</button>`
const MENUS = {
  acoes: () => item('data-vai="anexa"', 'Anexar arquivo', 'Imagem, planilha, PDF') + item('data-vai="cita"', 'Citar arquivo do projeto', 'O Claude olha direto nele')
    + '<hr>' + item('data-manda="/compact"', 'Resumir a conversa', 'Libera contexto e segue daqui') + item('data-manda="/clear"', 'Começar do zero', 'Limpa a memória desta conversa')
    + '<hr>' + item('data-vai="tudo"', tudo ? 'Mostrar só o importante' : 'Mostrar tudo que ele faz') + (info.terminal ? item('data-vai="terminal"', 'Ver terminal') : '')
    + ($('celular').getClientRects().length ? '' : item('data-vai="fone"', 'Continuar no celular')),
  modelo: () => {
    const at = (info.ajuste || {}).modelo
    if (!lista) return '<p>Buscando os modelos…</p>'
    const linhas = l => l.map(m => item(`data-modelo="${esc(m.id)}"`, m.nome, m.sobre, vezes(m.vezes), m.id === at)).join('')
    const antigo = lista.outros.some(m => m.id === at)
    return '<h2>Modelo só desta conversa</h2>' + linhas(lista.atuais)
      + (!lista.outros.length ? '' : antigo || menuDe.mais ? '<hr>' + linhas(lista.outros) : '<hr>' + item('data-vai="versoes"', 'Versões anteriores', '', String(lista.outros.length)))
      + (gasto && gasto.ctx > 20000 ? `<p>Trocar agora faz o Claude reler a conversa uma vez (${mil(gasto.ctx)}).</p>` : '')
  },
  contexto: () => menuContexto(),
  pasta: () => (vs.postMessage({ tipo: 'pastas' }), menuPasta()),
  modo: () => '<h2>O que ele faz sem perguntar</h2>' + MODOS.map(([id, nome, sobre]) => item(`data-modo="${id}"`, nome, sobre, '', id === (info.ajuste || {}).modo)).join(''),
  celular: () => (info.celular
    ? '<h2>Continuar no celular</h2><p>Esta conversa já aparece no app do Claude.</p>' + item('data-vai="link"', 'Abrir no navegador') + item('data-vai="copia"', 'Copiar o link') + (info.status === 'idle' ? item('data-vai="desliga"', 'Desligar') : '')
    : '<h2>Continuar no celular</h2><p>Liga esta conversa ao app do Claude, na mesma conta. Ela continua rodando neste computador, que precisa ficar ligado.</p>' + (info.status !== 'waiting' ? item('data-vai="celular"', 'Ligar') : '<p>Dá para ligar depois de responder o que ele pergunta.</p>')),
}
const folhaDe = id => $(id === 'pasta' ? 'menutopo' : 'menu')
function abreMenu(id, mais) {
  mandaVolume()
  volume = null
  if (menuDe) $(menuDe.id).setAttribute('aria-expanded', 'false')
  menuDe = id ? { id, mais } : null
  $('menu').hidden = $('menutopo').hidden = true
  if (!id) return
  if (id === 'modelo' && !lista) vs.postMessage({ tipo: 'modelos' })
  $(id).setAttribute('aria-expanded', 'true')
  const folha = folhaDe(id)
  folha.className = 'folha' + (['modo', 'celular', 'contexto'].includes(id) ? ' dir' : id === 'pasta' ? ' esq' : '')
  folha.style.bottom = id === 'contexto' ? `${folha.parentNode.getBoundingClientRect().bottom - $('contexto').getBoundingClientRect().top + 4}px` : ''
  if (id === 'pasta') folha.style.setProperty('--x', $(id).getBoundingClientRect().left - folha.parentNode.getBoundingClientRect().left + 'px')
  folha.innerHTML = MENUS[id]()
  folha.hidden = false
  if (id === 'contexto') pintaVolume()
  const b = folha.querySelector('[aria-checked="true"], input') || folha.querySelector('button')
  if (b) b.focus()
}
function vai(b) {
  const d = b.dataset
  if (d.vai === 'versoes') return abreMenu('modelo', true)
  if (d.vai === 'fone') return abreMenu('celular')
  abreMenu(null)
  $('txt').focus()
  if (d.modelo) vs.postMessage({ tipo: 'troca', modelo: d.modelo })
  else if (d.modo) vs.postMessage({ tipo: 'troca', modo: d.modo })
  else if (d.manda) manda(d.manda)
  else if (d.vai === 'tudo') trocaTudo()
  else if (d.vai === 'link' || d.vai === 'copia') vs.postMessage({ tipo: 'link', copia: d.vai === 'copia' })
  else if (d.vai === 'desliga') vs.postMessage({ tipo: 'celular', desliga: true })
  else vs.postMessage({ tipo: d.vai, cwd: d.cwd })
}
for (const id of Object.keys(MENUS)) $(id).onclick = e => { e.stopPropagation(); abreMenu(menuDe && menuDe.id === id ? null : id) }
$('dica').addEventListener('click', e => {
  const b = e.target.closest('[data-cala]')
  if (!b) return
  const nunca = b.dataset.cala === 'nunca'
  if (nunca) vs.postMessage({ tipo: 'calaAviso' })
  if (nunca && info.deepseek && gasto) gasto.calado = true
  else salva({ fechou: ['ds', 'ultra', 'max'].filter(x => $('form').classList.contains(x)).join() })
  pintaBarra()
  $('txt').focus()
})
$('medida').onclick = e => { if (!e.target.closest('button')) e.stopPropagation(), $('contexto').click() }
$('ultra').onclick = () => vs.postMessage({ tipo: 'troca', ultra: (info.ajuste || {}).ultra ? 'off' : 'on' })
$('menutopo').onclick = $('menu').onclick = e => { e.stopPropagation(); const b = e.target.closest('button'); if (b) vai(b) }
$('esforco').onclick = e => { const b = e.target.closest('[data-esforco]'); if (!b) return
  if (b.getAttribute('aria-disabled')) {
    clearTimeout(travou)
    travou = setTimeout(() => { travou = 0; pintaBarra() }, 6000)
    return pintaBarra()
  }
  vs.postMessage({ tipo: 'troca', esforco: b.dataset.esforco })
}
let travou = 0
document.addEventListener('click', () => abreMenu(null))
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menuDe) {
    e.stopPropagation()
    abreMenu(null)
    return $('txt').focus()
  }
  if (!menuDe || !/^Arrow(Up|Down)$/.test(e.key)) return
  e.preventDefault()
  const bs = [...folhaDe(menuDe.id).querySelectorAll('button')]
  if (!bs.length) return
  const i = bs.indexOf(document.activeElement)
  bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
}, true)

function junta(novos) {
  let doPlano = ''
  for (const i of novos) {
    if (i.k === 'res') { resultados.set(i.id, i); respostaDoPlano(i); doPlano = itens.some(x => x.plano && x.id === i.id) ? mudaPlano(i) : ''; continue }
    if (i.k === 'voce' && i.meio && doPlano && i.txt.trim() === doPlano) continue
    itens.push(i)
  }
}

const guardaInfo = () => { if (guarda.sid !== info.sid || JSON.stringify(guarda.escolha) !== JSON.stringify(info.escolha)) salva({ sid: info.sid, cfg: info.cfg, cwd: info.cwd, escolha: info.escolha }) }
function salva(m) { guarda = { ...guarda, ...m }; vs.setState(guarda) }
const cresce = () => { const t = $('txt'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 220) + 'px' }

function bandeja() {
  salva({ anexos })
  const r = $('rola'), noFim = noFimDaTela()
  $('anexos').innerHTML = anexos.map((a, n) => `<span class="anexo${a.uri ? '' : ' nome'}">${a.uri ? `<button type="button" data-abre="${esc(a.arq)}" aria-label="Abrir a imagem ${n + 1}"><img src="${esc(a.uri)}" alt="Imagem ${n + 1}"></button>` : `<b>${esc(a.nome || a.arq)}</b>`}<button type="button" class="x" data-tira="${n}" title="Tirar" aria-label="Tirar ${a.uri ? `a imagem ${n + 1}` : esc(a.nome || a.arq)}"><svg viewBox="0 0 16 16"><path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/></svg></button></span>`).join('')
  $('anexos').hidden = !anexos.length
  $('form').classList.toggle('tem', !!anexos.length)
  if (noFim) r.scrollTop = r.scrollHeight
}

const SO_COMANDO = /^\/(clear|compact|autocompact)(\s|$)/
function manda(t) {
  voz.mandou()
  const plano = planoNaTela() && !t.trim().startsWith('/') && (t.trim() || anexos.length) && planoNaTela().id
  if (info.status === 'waiting' && !info.tela && !plano && !(info.barrado && info.barrado.voltou)) return daCaixa(t)
  if (anexos.length && t === $('txt').value && !SO_COMANDO.test(t.trim())) {
    t = [t.trim(), ...anexos.map(a => a.arq)].filter(Boolean).join('\n')
    anexos = []
    bandeja()
  }
  if (!t.trim()) return
  if (plano) {
    planoDito = { id: plano, txt: t }
    vs.postMessage({ tipo: 'responde', id: plano, op: 'muda', txt: t })
    return desenha(true)
  }
  const id = `m${Date.now()}-${Math.random()}`
  info.fila = [...(info.fila || []), { id, txt: t, na: ['busy', 'fora'].includes(info.status) ? 'fila' : ['parada', 'abrindo'].includes(info.status) ? 'abre' : 'vai' }]
  vs.postMessage({ tipo: 'manda', txt: t, id })
  desenha(true)
}

function renumera(eram) {
  const quem = i => i.uuid || i.id
  const agora = new Map(itens.map(i => [quem(i), i.n]))
  const era = eram.find(i => quem(i) && agora.has(quem(i)))
  const d = era ? agora.get(quem(era)) - era.n : 0
  if (voltando) voltando = agora.has(voltando.uuid) ? { ...voltando, n: agora.get(voltando.uuid) } : undefined
  if (!d) return
  const l = [...abertos]
  abertos.clear()
  for (const [k, v] of l) abertos.set(k.replace(/^([vgtc])([\d.]+)$/, (_, c, n) => c + (Number(n) + d)), v)
}

let lido
const voltouAver = () => { if (itens.length && itens.at(-1).n <= info.visto) lido = info.visto }
window.addEventListener('focus', voltouAver)

window.addEventListener('message', ({ data: m }) => {
  if (m.t === 'tudo') {
    const eram = itens
    const y = $('rola').scrollHeight - $('rola').scrollTop
    itens = []; resultados = new Map(); vistas = new Map(); prontos.clear()
    if (m.outra) abertos.clear()
    for (const n of nos.values()) n.el.remove()
    nos.clear()
    info = m.info
    guardaInfo()
    const lia = m.volta && inicial.lia
    junta(m.itens)
    renumera(eram)
    if (m.antes) lido = info.visto
    else voltouAver()
    cabeca(); desenha(!m.antes)
    if (m.antes) $('rola').scrollTop = $('rola').scrollHeight - y
    else if (lia) $('rola').scrollTop = lia
    const novo = nos.get('novo')
    if (novo && !m.antes && !m.volta) $('rola').scrollTop += novo.el.getBoundingClientRect().top - $('rola').getBoundingClientRect().top - 12
  } else if (m.t === 'mais') {
    if (m.info) info = m.info
    guardaInfo()
    junta(m.itens || [])
    cabeca(); desenha()
  } else if (m.t === 'cola') {
    anexos.push({ arq: m.arq, uri: m.uri, nome: m.nome })
    bandeja(); $('txt').focus()
  } else if (m.t === 'gasto') {
    const calou = gasto && !!gasto.calado !== !!m.gasto.calado
    gasto = m.gasto
    pintaGasto()
    if (calou) pintaBarra()
  } else if (m.t === 'modelos') {
    lista = m
    if (menuDe && menuDe.id === 'modelo') abreMenu('modelo')
  } else if (m.t === 'menu') abreMenu(m.id)
  else if (m.t === 'poe') {
    $('txt').setRangeText(m.txt, $('txt').selectionStart, $('txt').selectionEnd, 'end')
    $('txt').focus(); $('txt').oninput()
  } else if (m.t === 'html') verMini(m)
  else if (m.t === 'vistas') {
    vistas.set(m.n, m.lista)
    if (m.lista.length) desenha()
  } else if (m.t === 'previa') {
    if (naLupa && naLupa.dataset.previa === m.passo) abrePrevia(naLupa, m.v)
  } else if (m.t === 'pensou') {
    if (naLupa && naLupa.dataset.pensou === String(m.de)) abreDetalhe(naLupa, m.lista.length && { nome: m.lista.length > 1 ? `Pensou ${m.lista.length} vezes` : 'O que pensou', dentro: detalhe.pensou(m.lista), fim: true, aviso: info.status === 'busy' && outraVez(m.de) === undefined ? 'o de agora aparece quando terminar' : '' })
  } else if (m.t === 'volta') {
    if (planoDito && planoDito.txt === m.txt) planoDito = null
    $('txt').value = [$('txt').value, m.txt].filter(Boolean).join('\n')
    $('txt').oninput(); desenha()
  }
})

const olho = new IntersectionObserver(es => {
  for (const { target: x, isIntersecting: perto } of es) {
    if (!x.isConnected) olho.unobserve(x)
    else if (x.dataset.mini) {
      if (!perto) x.replaceChildren()
      else if (!x.firstChild) vs.postMessage({ tipo: 'html', arq: x.dataset.mini })
    } else if (perto) {
      olho.unobserve(x)
      if (!x.querySelector('iframe')) verPronto(x.querySelector('[data-pronto]'), true)
    }
  }
}, { root: $('rola'), rootMargin: '300px' })
const temAlgo = q => { const d = q.contentDocument; return !!(d && d.body && (d.body.innerText.trim() || d.querySelector('img, svg, video, input, button'))) }
const LARGA = 960

function verMini(m) {
  for (const x of document.querySelectorAll('[data-mini]')) {
    if (x.dataset.mini !== m.arq || x.firstChild) continue
    const nada = () => { x.textContent = ''; x.classList.add('nada') }
    if (!m.txt) { nada(); continue }
    x.classList.remove('nada')
    const q = folha(m.txt)
    const z = x.clientWidth / LARGA
    q.style.cssText = `width:${LARGA}px;height:${Math.ceil(x.clientHeight / z)}px;transform:scale(${z})`
    q.inert = true
    q.onload = () => temAlgo(q) || nada()
    x.append(q)
  }
}

function verPronto(b, auto) {
  const fig = b.closest('figure')
  const ja = fig.querySelector('iframe')
  fig.querySelector('pre').hidden = !ja
  b.textContent = ja ? 'Ver pronto' : 'Ver o código'
  if (ja) return ja.remove()
  fig.append(quadro(fig.querySelector('pre').textContent, auto && (() => verPronto(b))))
}

function folha(txt) {
  const q = document.createElement('iframe')
  q.setAttribute('sandbox', 'allow-same-origin')
  q.title = 'Exemplo pronto'
  q.srcdoc = txt
  return q
}

function quadro(txt, vazio) {
  const rola = $('rola'), noFim = vazio && noFimDaTela(), q = folha(txt)
  q.onload = () => {
    if (vazio && !temAlgo(q)) return vazio()
    q.style.height = Math.min(360, q.contentDocument ? q.contentDocument.documentElement.scrollHeight : 320) + 'px'
    if (noFim) rola.scrollTop = rola.scrollHeight
  }
  return q
}

const lupa = document.createElement('div')
lupa.id = 'lupa'
lupa.setAttribute('aria-hidden', 'true')
document.body.append(lupa)
let naLupa = null
let esperaLupa
function fechaLupa() {
  clearTimeout(esperaLupa)
  perto(false)
  naLupa = null
  lupa.className = ''
  lupa.removeAttribute('style')
  lupa.replaceChildren()
}
function abreLupa(b) {
  const img = b.querySelector('img')
  const mini = b.querySelector('.mini iframe')
  const L = innerWidth - 32
  const A = innerHeight - 72
  let x
  if (img && img.naturalWidth) {
    if (img.naturalWidth <= img.clientWidth && img.naturalHeight <= img.clientHeight) return fechaLupa()
    const z = Math.min(1, L / img.naturalWidth, A / img.naturalHeight)
    x = new Image()
    x.src = img.src
    x.style.cssText = `width:${Math.round(img.naturalWidth * z)}px;height:${Math.round(img.naturalHeight * z)}px`
  } else if (mini) {
    const z = Math.min(1, L / LARGA)
    const q = folha(mini.srcdoc)
    const alt = Math.min(A, Math.max(200, (mini.contentDocument ? mini.contentDocument.documentElement.scrollHeight : 720) * z))
    q.style.cssText = `width:${LARGA}px;height:${Math.ceil(alt / z)}px;transform:scale(${z})`
    q.inert = true
    x = document.createElement('div')
    x.className = 'mini'
    x.style.cssText = `width:${Math.round(LARGA * z)}px;height:${Math.round(alt)}px`
    x.append(q)
  } else return fechaLupa()
  const nome = document.createElement('span')
  nome.textContent = img ? img.alt : b.textContent
  if (veioMouse) nome.append(Object.assign(document.createElement('small'), { textContent: 'role para aproximar' }))
  lupa.replaceChildren(x, nome)
  lupa.removeAttribute('style')
  lupa.className = 'sim'
  perto(veioMouse)
}

let vez1 = 1, base1 = null, atento = false
function perto(sim) {
  vez1 = 1
  if (sim === atento) return
  atento = sim
  document[sim ? 'addEventListener' : 'removeEventListener']('wheel', aproxima, { passive: false, capture: true })
}
function passeia(e) {
  const x = lupa.firstElementChild, w = base1.width * vez1, h = base1.height * vez1, M = 24
  const onde = (tam, area, m) => (tam <= area - 2 * M ? (area - tam) / 2 : M - (tam - area + 2 * M) * Math.max(0, Math.min(1, m / area)))
  x.style.transformOrigin = '0 0'
  x.style.transform = `translate(${Math.round(onde(w, innerWidth, e.clientX) - base1.left)}px,${Math.round(onde(h, innerHeight, e.clientY) - base1.top)}px) scale(${vez1.toFixed(3)})`
}
function aproxima(e) {
  if (!lupa.matches('.sim')) return
  const nova = Math.min(8, vez1 * Math.exp(-Math.max(-120, Math.min(120, e.deltaMode ? e.deltaY * 40 : e.deltaY)) * 0.0025))
  if (vez1 === 1 && nova <= 1) return
  e.preventDefault()
  e.stopPropagation()
  if (vez1 === 1) base1 = lupa.firstElementChild.getBoundingClientRect()
  vez1 = nova < 1.05 ? 1 : nova
  lupa.classList.toggle('perto', vez1 > 1)
  if (vez1 > 1) passeia(e)
  else lupa.firstElementChild.style.transform = ''
}
document.addEventListener('pointermove', e => { if (vez1 > 1) passeia(e) }, { passive: true })

const pedePrevia = s => {
  const { previa, det, pensou } = s.dataset
  if (previa) return vs.postMessage({ tipo: 'ver', passo: previa })
  if (pensou) return vs.postMessage({ tipo: 'pensou', de: Number(pensou), ate: outraVez(Number(pensou)) })
  const ps = det.split(',').map(id => itens.find(i => i.k === 'passo' && i.id === id)).filter(Boolean)
  abreDetalhe(s, ps.length > 1 ? detalhe.varios(ps) : ps[0] && detalhe.passo(ps[0]))
}
const chaveDe = s => (s && (s.dataset.previa || s.dataset.det || (s.dataset.pensou && 'z' + s.dataset.pensou))) || ''
let prende = false
function abreDetalhe(s, d) {
  if (!d) return fechaLupa()
  const e = espacos(s), q = document.createElement('figure'), x = document.createElement('div'), pe = document.createElement('footer')
  q.style.cssText = `max-width:${Math.min(e.w, 760)}px;max-height:${e.h}px`
  q.inert = !prende
  x.className = 'pv-c det'
  x.innerHTML = d.dentro
  pe.innerHTML = `<b>${esc(d.nome)}</b>${d.onde ? `<span>${esc(d.onde)}</span>` : ''}${d.t ? `<time>às ${obra.hora(d.t, { second: '2-digit' })}${d.tempo ? ` · ${tempo(d.tempo)}` : ''}</time>` : ''}<em></em>`
  q.append(x, pe)
  lupa.replaceChildren(q)
  lupa.className = 'pv'
  lupa.style.setProperty('--de', e.r.top - 2 + 'px')
  lupa.style.setProperty('--ate', e.r.bottom + 2 + 'px')
  const ruim = x.querySelector('.grave .ruim')
  const rola = d.fim ? x : x.querySelector('.res pre') || x
  if (d.fim) x.scrollTop = x.scrollHeight
  else if (ruim) rola.scrollTop = ruim.offsetTop - rola.offsetTop - rola.clientHeight / 3
  const borda = () => { for (const p of [x, ...x.querySelectorAll('pre')]) p.classList.toggle('sobe', p.scrollTop > 2), p.classList.toggle('desce', p.scrollHeight - p.scrollTop - p.clientHeight > 2) }
  borda()
  if (prende) x.addEventListener('scroll', borda, { passive: true })
  const mais = [x, ...x.querySelectorAll('pre')].some(p => p.matches('.sobe, .desce'))
  pe.lastChild.textContent = d.aviso || (mais && !prende ? 'clique para ler tudo' : '')
  q.style.left = Math.max(e.M, Math.min(e.x, innerWidth - e.M - q.offsetWidth)) + 'px'
  q.style.top = e.y(q.offsetHeight) + 'px'
  lupa.className = 'pv sim' + (prende ? ' preso' : '')
  prende = false
}
const SINAL = { '+': 'veio', '-': 'foi' }
function mdMudou(l) {
  const partes = [[]]
  let cerca = false
  for (const x of l) {
    if (/^\s*(```|~~~)/.test(x[1]) && x[0] !== '-') cerca = !cerca
    if (!x[1].trim() && x[0] !== '-' && !cerca) partes.push([])
    else partes.at(-1).push(x)
  }
  const junto = []
  for (const b of partes) {
    const novo = b.some(x => x[0] === '+'), foi = b.filter(x => x[0] === '-').map(x => x[1]), a = junto.at(-1), txt = b.filter(x => x[0] !== '-').map(x => x[1]).join('\n')
    if (a && !a.novo && !novo && !foi.length) a.txt += '\n\n' + txt
    else junto.push({ novo, foi, txt })
  }
  return junto.map(b => (b.foi.length ? `<div class="foi">${b.foi.map(linha).join('<br>')}</div>` : '') + (b.novo ? `<div class="veio">${md(b.txt)}</div>` : md(b.txt))).join('')
}
function tabela(l) {
  const sep = [';', '\t', ','].find(s => l[0][1].includes(s))
  const ls = sep && l.map(([c, t]) => [c, [...t.matchAll(new RegExp(`(?:^|${sep})(?:"((?:[^"]|"")*)"|([^${sep}]*))`, 'g'))].map(m => (m[1] === undefined ? m[2] : m[1].replace(/""/g, '"')).trim())])
  if (!ls || ls[0][1].length > 12 || ls.some(x => x[1].length !== ls[0][1].length)) return
  return `<table>${ls.map(([c, cs], n) => `<tr${SINAL[c] ? ` class="${SINAL[c]}"` : ''}>${cs.map(t => (n ? celula(esc(t)) : `<th>${esc(t)}</th>`)).join('')}</tr>`).join('')}</table>`
}
function desenhaPrevia(v) {
  const x = document.createElement('div')
  const tab = v.como === 'csv' && !v.parte && !v.resto && tabela(v.l)
  x.className = 'pv-c' + (v.como === 'md' ? ' ler' : '')
  if (v.tipo === 'nada') x.innerHTML = `<p>${esc(v.diz)}</p>`
  else if (v.como === 'md') x.innerHTML = mdMudou(v.l)
  else if (tab) x.innerHTML = tab
  else if (v.tipo === 'txt') x.innerHTML = `<pre class="dif">${v.l.map(([c, t]) => { const g = c === '+' ? 'ins' : c === '-' ? 'del' : 'span'; return `<${g}>${esc(t) || ' '}</${g}>` }).join('')}</pre>`
  return x
}
function espacos(s) {
  const r = s.getBoundingClientRect(), M = 12
  const W = innerWidth < 800 ? innerWidth - 2 * M : innerWidth * 0.7
  const lado = (s.querySelector('.ob-r') || s).getBoundingClientRect().right + M
  return [
    { x: r.left, w: innerWidth - 2 * M, h: innerHeight - r.bottom - 2 * M, y: () => r.bottom + M },
    { x: r.left, w: innerWidth - 2 * M, h: r.top - 2 * M, y: a => r.top - M - a },
    { x: lado, w: innerWidth - lado - M, h: innerHeight - 2 * M, y: a => Math.max(M, Math.min(innerHeight - M - a, r.top - a / 3)) },
  ].map(e => ({ ...e, r, M, w: Math.min(e.w, W), h: Math.min(e.h, innerHeight * 0.75) })).filter((e, n) => n < 2 || e.w > 480).sort((a, b) => b.w * b.h - a.w * a.h)[0]
}
function abrePrevia(s, v) {
  const p = itens.find(i => i.k === 'passo' && i.id === s.dataset.previa) || {}
  const e = espacos(s)
  const q = document.createElement('figure'), x = desenhaPrevia(v), pe = document.createElement('footer')
  q.style.cssText = `max-width:${e.w}px;max-height:${e.h}px`
  q.inert = true
  pe.innerHTML = `<b>${esc(v.nome)}</b>${v.onde ? `<span>${esc(v.onde)}</span>` : ''}${p.t ? `<time>às ${obra.hora(p.t, { second: '2-digit' })}</time>` : ''}<em></em>`
  q.append(x, pe)
  lupa.replaceChildren(q)
  lupa.className = 'pv'
  lupa.style.setProperty('--de', e.r.top - 2 + 'px')
  lupa.style.setProperty('--ate', e.r.bottom + 2 + 'px')
  let corta
  const pronta = () => {
    if (!q.isConnected) return
    const abaixo = v.tipo === 'html' ? !!corta : x.scrollHeight - x.scrollTop - x.clientHeight > 2
    const ls = [...x.querySelectorAll('pre > *, tr')].filter(l => !l.matches('del, .foi') && l.offsetTop + l.offsetHeight > x.scrollTop + x.clientHeight + 1).length + (v.resto || 0)
    pe.lastChild.textContent = v.parte ? 'arquivo grande: só uma parte' : v.depois ? 'o arquivo mudou depois deste passo' : ls && v.como !== 'md' ? `mais ${plural(ls, 'linha', 'linhas')}` : abaixo || v.resto ? 'continua' : ''
    x.classList.toggle('sobe', x.scrollTop > 2)
    x.classList.toggle('desce', abaixo)
    q.style.left = Math.max(e.M, Math.min(e.x, innerWidth - e.M - q.offsetWidth)) + 'px'
    q.style.top = e.y(q.offsetHeight) + 'px'
    lupa.className = 'pv sim'
    perto(veioMouse && /^(img|html)$/.test(v.tipo))
  }
  const cabe = e.h - pe.offsetHeight - 2
  const nada = diz => { x.innerHTML = `<p>${diz}</p>`; pronta() }
  if (v.tipo === 'img') {
    const i = new Image()
    i.onload = () => {
      const z = Math.min(1, (e.w - 2) / i.naturalWidth, cabe / i.naturalHeight)
      i.style.cssText = `width:${Math.round(i.naturalWidth * z)}px;height:${Math.round(i.naturalHeight * z)}px`
      x.append(i)
      pronta()
    }
    i.onerror = () => nada('Não consegui mostrar esta imagem')
    i.src = v.uri
  } else if (v.tipo === 'html') {
    const f = folha(v.txt)
    let L = Math.min(LARGA, Math.max(480, e.w * 1.3)), z
    const alto = a => {
      z = Math.min(1, (e.w - 2) / L)
      f.style.cssText = `width:${L}px;height:${a}px;transform:scale(${z})`
      x.style.cssText = `width:${Math.floor(L * z)}px;height:${Math.floor(a * z)}px`
    }
    alto(L * 0.6)
    f.onload = () => {
      if (!temAlgo(f)) return x.removeAttribute('style'), nada('Esta página só aparece no navegador')
      const d = f.contentDocument.documentElement
      if (d.scrollWidth > L) alto((L = d.scrollWidth) * 0.6)
      const todo = d.scrollHeight
      corta = todo * z > cabe + 1
      alto(Math.min(todo, cabe / z))
      pronta()
    }
    x.append(f)
  } else {
    const pre = x.querySelector(':scope > .dif')
    const alvo = v.alvo > -1 && (pre ? pre.children[v.alvo] : x.querySelector('.veio, .foi'))
    if (alvo) x.scrollTop = alvo.offsetTop - x.clientHeight / 4
    pronta()
  }
}

const comPrevia = t => { const s = t.closest('[data-ve]'); return s && (lupa.className || t.closest('.ob-t, .pz')) ? s : null }
let veioMouse = false
let mouse = ''
let calada = ''
const onde1 = e => e.screenX + ',' + e.screenY
document.addEventListener('pointermove', e => { mouse = onde1(e) }, { passive: true })
document.addEventListener('pointerover', e => {
  if (lupa.matches('.preso, .perto')) return
  let b = e.pointerType === 'mouse' ? e.target.closest('.fotos button, .olhou button, .juntos button, .anexo [data-abre]') || comPrevia(e.target) : null
  if (b === naLupa) return
  const passo = b && chaveDe(b)
  if (passo && chaveDe(naLupa) === passo) return void (naLupa = b)
  if (passo !== calada) calada = ''
  else if (passo) b = null
  if (passo && mouse === onde1(e)) b = null
  const ja = lupa.className
  clearTimeout(esperaLupa)
  if (!b) return fechaLupa()
  naLupa = b
  veioMouse = mouse !== onde1(e)
  esperaLupa = setTimeout(() => (!naLupa.isConnected ? fechaLupa() : passo ? pedePrevia(naLupa) : abreLupa(naLupa)), passo ? (ja ? 80 : 300) : ja ? 0 : 220)
})
document.documentElement.addEventListener('pointerleave', () => lupa.matches('.preso') || fechaLupa())
for (const ev of ['wheel', 'blur']) addEventListener(ev, e => { if (!lupa.matches('.preso') || (ev === 'wheel' && !lupa.contains(e.target))) fechaLupa() }, { passive: true })
function cala(e) {
  if (e && e.type === 'pointerdown' && lupa.matches('.preso') && lupa.firstChild.contains(e.target)) return
  if (naLupa) calada = chaveDe(naLupa)
  fechaLupa()
}
addEventListener('pointerdown', cala, { passive: true })
addEventListener('keydown', e => {
  const s = e.key === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.target.closest('[data-previa], [data-det], [data-pensou]')
  const era = naLupa
  if (e.key === 'Escape' && lupa.className) e.stopPropagation()
  cala()
  veioMouse = false
  if (s && era !== s) pedePrevia((naLupa = s))
}, true)
const segura = e => {
  const s = e.target.closest('[data-pensou]')
  if (!s || (e.type === 'keydown' && !/^(Enter| )$/.test(e.key))) return
  e.preventDefault()
  prende = true
  pedePrevia((naLupa = s))
}
document.addEventListener('click', segura)
document.addEventListener('keydown', e => { if (e.target.matches('div[data-pensou]')) segura(e) })

document.addEventListener('click', async e => {
  const b = e.target.closest('button, a[data-arq]')
  if (!b) return
  if (b.dataset.arq) { e.preventDefault(); return vs.postMessage({ tipo: 'arquivo', arq: b.dataset.arq }) }
  if (b.dataset.vira) {
    const k = b.dataset.vira, abre = !abertos.get(k)
    abertos.set(k, abre)
    return semMexer(() => (b.isConnected ? b : document.querySelector(`[data-vira="${CSS.escape(k)}"]`)), abre, () => desenha(false, true))
  }
  if (b.dataset.abre) return vs.postMessage({ tipo: 'abre', arq: b.dataset.abre })
  if (b.dataset.tira) { anexos.splice(Number(b.dataset.tira), 1); fechaLupa(); $('txt').focus(); return bandeja() }
  if (b.dataset.op) {
    b.closest('.quer').classList.add('foi')
    if (b.dataset.id === perg.id) pergAcabou()
    return vs.postMessage({ tipo: 'responde', id: b.dataset.id, op: b.dataset.op, txt: motivo(b.dataset.op) })
  }
  if ('terminal' in b.dataset) return vs.postMessage({ tipo: 'terminal' })
  if (b.dataset.diz) {
    if (b.dataset.diz === 'conta' || b.dataset.diz === 'segue') b.closest('.ops').classList.add('foi')
    return vs.postMessage({ tipo: b.dataset.diz })
  }
  if ('pronto' in b.dataset) return verPronto(b)
  if (b.dataset.manda) return manda(b.dataset.manda)
  if (b.dataset.escolhe) { b.closest('.ops').classList.add('foi'); $('txt').focus(); return vs.postMessage({ tipo: 'escolhe', op: Number(b.dataset.escolhe), n: Number(b.dataset.n) }) }
  if (b.dataset.repo) { b.closest('.ops').classList.add('foi'); $('txt').focus(); return vs.postMessage({ tipo: 'repo', op: Number(b.dataset.repo) }) }
  if (b.dataset.cancela) { b.disabled = true; $('txt').focus(); return vs.postMessage({ tipo: 'cancela', id: b.dataset.cancela }) }
  const txt = 'copia' in b.dataset ? b.closest('figure').querySelector('pre').textContent
    : b.dataset.copiaMd ? (itens.find(i => i.n === Number(b.dataset.copiaMd)) || {}).txt : undefined
  if (txt === undefined) return
  await navigator.clipboard.writeText(txt)
  const era = b.innerHTML
  b.innerHTML = b.classList.contains('ic') ? '<svg viewBox="0 0 16 16"><path d="m3.5 8.5 3 3 6-7"/></svg>' : 'Copiado'
  setTimeout(() => (b.innerHTML = era), 1500)
})
document.addEventListener('click', e => {
  const s = e.target.closest('#lista details[data-k] > summary')
  if (!s || e.defaultPrevented) return
  e.preventDefault()
  const d = s.parentElement, k = d.dataset.k, abre = !d.open
  abertos.set(k, abre)
  if (!abre) for (const x of d.querySelectorAll('[data-k]')) abertos.delete(x.dataset.k)
  semMexer(() => (s.isConnected ? s : document.querySelector(`#lista details[data-k="${CSS.escape(k)}"] > summary`)), abre, () => {
    d.open = abre
    if (d.classList.contains('passo')) desenha(false, true)
  })
})
document.addEventListener('toggle', e => {
  const d = e.target
  if (!d.dataset || !d.dataset.k) return
  const mudou = !!abertos.get(d.dataset.k) !== d.open
  abertos.set(d.dataset.k, d.open)
  if (!d.open) for (const x of d.querySelectorAll('[data-k]')) abertos.delete(x.dataset.k)
  if (mudou && d.classList.contains('passo')) desenha()
}, true)

function trocaTudo() {
  tudo = !tudo
  salva({ tudo })
  abertos.clear()
  desenha()
}
document.addEventListener('load', e => { if (e.target.tagName === 'IMG' && $('desce').hidden && !lendo) $('rola').scrollTop = $('rola').scrollHeight }, true)
$('verTrava').onclick = () => vs.postMessage({ tipo: info.status === 'fora' ? 'assume' : info.status === 'parada' && info.fechou ? 'segue' : 'terminal' })
$('parar').onclick = () => vs.postMessage({ tipo: 'para' })
$('antes').onclick = () => vs.postMessage({ tipo: 'antes' })
$('desce').onclick = vaiAoFim
let rolando
$('rola').onscroll = () => {
  const r = $('rola')
  if (folga && falta() > 0) poeFolga(folga - falta())
  if (!folga && falta() < 2) lendo = false
  $('desce').hidden = falta() - folga < 60
  clearTimeout(rolando)
  rolando = setTimeout(() => salva({ lia: $('desce').hidden ? 0 : r.scrollTop }), 300)
}
$('form').onsubmit = e => {
  e.preventDefault()
  if (manda($('txt').value) === false) return
  $('txt').value = ''
  salva({ rascunho: '' })
  cresce()
}
$('txt').oninput = () => { cresce(); salva({ rascunho: $('txt').value }) }
$('txt').onkeydown = e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit() }
  if (e.key === 'Escape' && ['busy', 'waiting'].includes(info.status)) vs.postMessage({ tipo: 'para' })
}
const LADO = 1920
function menor(url, tipo) {
  return new Promise(ok => {
    if (!/png|jpe?g|webp/.test(tipo)) return ok(url)
    const i = new Image()
    i.onerror = () => ok(url)
    i.onload = () => {
      const z = LADO / Math.max(i.naturalWidth, i.naturalHeight)
      if (!(z < 1)) return ok(url)
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(i.naturalWidth * z), height: Math.round(i.naturalHeight * z) }), g = c.getContext('2d')
      g.imageSmoothingQuality = 'high'
      g.drawImage(i, 0, 0, c.width, c.height)
      ok(c.toDataURL(tipo, 0.9))
    }
    i.src = url
  })
}
$('txt').onpaste = e => {
  for (const f of e.clipboardData.files) {
    if (!f.type.startsWith('image/')) continue
    e.preventDefault()
    const r = new FileReader()
    r.onload = () => menor(String(r.result), f.type).then(u => vs.postMessage({ tipo: 'imagem', mime: u.slice(5, u.indexOf(';')), b64: u.split(',')[1] }))
    r.readAsDataURL(f)
  }
}
document.querySelector('.ideias').onclick = e => { const b = e.target.closest('button'); if (b) { $('txt').value = b.dataset.ideia; $('txt').oninput(); $('txt').focus() } }
$('txt').value = guarda.rascunho || ''
anexos = guarda.anexos || []
bandeja()
cresce()
addEventListener('DOMContentLoaded', () => {
  $('txt').focus({ preventScroll: true })
  vs.postMessage({ tipo: 'pronto' })
})
