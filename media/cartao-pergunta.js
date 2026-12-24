let perg = { id: '', n: 0, r: [], fim: false }
let pergFalta = false
const PERG_DECIDA = 'Decida você: escolha o que achar melhor.'

const pergPasso = n => perg.r[n] || { m: [], t: '' }
const pergTem = r => !!(r && (r.d || r.m.length || r.t.trim()))
const pergMinhas = (q, r) => (r.d || (!q.varias && r.m.length) ? '' : r.t.trim())
const pergResposta = (q, r) => (q.varias ? [...(r.d ? [PERG_DECIDA] : r.m.map(i => q.ops[i].nome)), pergMinhas(q, r)].filter(Boolean) : r.d ? PERG_DECIDA : pergMinhas(q, r) || q.ops[r.m[0]].nome)
const pergTexto = p => p.qs.map(q => [q.txt, ...q.ops.map(o => o.nome)].join('\n')).join('\n\n')
const pergUltima = p => !perg.fim && p.qs.every((q, n) => n === perg.n || pergTem(perg.r[n]))

function cartaoPergunta(p, op, term) {
  const casca = (t, lado, corpo) => `<section class="ler quer perg"><strong class="rot">${t}${lado ? `<span>${lado}</span>` : ''}</strong>${corpo}</section>`
  const fala = t => `<p>${linha(t).replace(/\n/g, '<br>')}</p>`
  if (perg.id !== p.id) {
    const g = guarda.perg || {}, qs = pergTexto(p)
    perg = g.id === p.id || (g.qs === qs && !g.foi) ? { ...g, id: p.id } : { id: p.id, qs, n: 0, r: [], fim: false }
    pergFalta = false
  }
  const escrito = p.livre ? '' : perg.r.map(r => (r ? r.t.trim() : '')).filter(Boolean).join('\n\n')
  const resto = escrito && `<p class="sub">A janela recarregou e o que você escreveu não vai mais por aqui. Copie e cole no terminal.</p>${objeto(escrito, '')}`
  if (p.so) return casca('Pergunta para você', p.qs.length > 1 ? `${p.qs.length} perguntas` : '', `${p.qs.map(q => fala(q.txt)).join('')}<p class="sub">Esta você responde no terminal.</p>${resto}<div class="ops">${term}</div>`)
  const bt = (k, t, cls) => `<button type="button" data-perg="${k}"${cls ? ` class="${cls}"` : ''}>${t}</button>`
  const varios = p.qs.length > 1
  const volta = perg.n ? bt('volta', 'Voltar') : ''
  const q = p.qs[perg.n]
  if (!q) return casca('Confira antes de enviar', '', `<div class="ops coluna">${p.qs.map((x, n) => bt('em' + n, `<span>${esc(x.txt)}</span><b>${esc([].concat(pergResposta(x, perg.r[n])).join(', '))}</b><i>Mudar</i>`)).join('')}</div><div class="ops">${bt('envia', 'Enviar respostas', 'cheio')}${volta}${term}</div>`)
  const r = pergPasso(perg.n)
  const umSo = !varios && !q.varias
  const dentro = (nome, sobre) => `<b>${esc(nome)}</b>${sobre ? `<span>${esc(sobre)}</span>` : ''}`
  const linhaDe = (k, nome, sobre, certo) => (q.varias ? `<label><input type="checkbox" data-perg="${k}"${certo ? ' checked' : ''}><span>${dentro(nome, sobre)}</span></label>`
    : umSo ? `<button data-id="${esc(p.id)}" data-op="${k}">${dentro(nome, sobre)}</button>`
    : `<button type="button" data-perg="${k}" aria-pressed="${certo}">${dentro(nome, sobre)}</button>`)
  const previa = t => (!t ? '' : `<div class="previa">${/```/.test(t) ? md(t) : `<pre>${esc(t)}</pre>`}</div>`)
  const ops = q.ops.map((o, i) => { const h = linhaDe(i, o.nome, o.sobre, r.m.includes(i)); return q.ops.some(x => x.previa) ? `<div>${h}${previa(o.previa)}</div>` : h }).join('')
  const campo = !p.livre ? '' : `<label class="outra"><span>${ops ? 'Outra resposta' : 'Sua resposta'}${ops && q.varias ? '<i>vai junto com o que você marcar</i>' : ''}</span><textarea rows="1" data-outra placeholder="Escreva aqui"></textarea></label>`
  return casca('Pergunta para você', varios ? `${perg.n + 1} de ${p.qs.length}` : '',
    `${fala(q.txt)}<div class="ops coluna${q.ops.some(x => x.previa) ? ' lado' : ''}" role="group" aria-label="${esc(q.txt)}">${ops}</div>${campo}${resto}${pergFalta ? '<p class="sub falta" role="alert">Marque pelo menos uma ou escreva sua resposta.</p>' : ''}<div class="ops">${p.livre ? bt('segue', '', 'cheio') : ''}${volta}${p.livre ? `<button type="button" data-perg="decide" class="leve" aria-pressed="${!!r.d}">Decida por mim</button>` : ''}${term}</div>`)
}

function pergCampo(el, escreve) {
  const era = el.querySelector('[data-outra]'), foco = era && era === document.activeElement && [era.selectionStart, era.selectionEnd]
  escreve()
  const t = el.querySelector('[data-outra]')
  if (!t) return foco && $('txt').focus()
  t.value = pergPasso(perg.n).t
  if (foco) t.focus({ preventScroll: true }), t.setSelectionRange(...foco)
  pergBotao(el)
}
function pergBotao(el) {
  const p = info.pede, q = p.qs[perg.n], r = pergPasso(perg.n), b = el.querySelector('[data-perg=segue]')
  el.querySelector('.outra').classList.toggle('vale', !!pergMinhas(q, r))
  b.hidden = !q.varias && !pergTem(r)
  b.textContent = p.qs.length < 2 ? 'Responder' : pergMinhas(q, r) && pergUltima(p) ? 'Enviar respostas' : 'Continuar'
}

const naoFoi = document.createElement('div')
naoFoi.id = 'naofoi'
naoFoi.setAttribute('role', 'status')
document.getElementById('form').before(naoFoi)
const avisaCaixa = t => { naoFoi.textContent = t }

function pergAcabou() {
  if (guarda.perg && !guarda.perg.foi) salva({ perg: { ...guarda.perg, foi: true } })
}
let pergVez = ''
addEventListener('message', ({ data: m }) => {
  if (!m.info) return
  if (['busy', 'idle'].includes(m.info.status)) pergAcabou()
  const p = m.info.status === 'waiting' && (m.info.pede || { tipo: 'nada' })
  const k = p ? p.id || p.tipo : ''
  if (k === pergVez) return
  pergVez = k
  avisaCaixa('')
})

function pergPinta(foco) {
  salva({ perg })
  avisaCaixa('')
  desenha()
  const el = foco && nos.get('pede').el.querySelector(foco)
  if (el) el.focus()
}
function pergEntrega(p) {
  perg.foi = true
  salva({ perg })
  nos.get('pede').el.firstChild.classList.add('foi')
  if (document.activeElement.matches('[data-outra]')) $('txt').focus()
  vs.postMessage({ tipo: 'responde', id: p.id, respostas: p.qs.map((q, n) => pergResposta(q, perg.r[n])) })
}
function pergAdiante(p, foco) {
  pergFalta = false
  if (p.qs.length === 1) return avisaCaixa(''), pergEntrega(p)
  const vaga = p.qs.findIndex((q, n) => !pergTem(perg.r[n]))
  perg.n = !perg.fim ? perg.n + 1 : vaga < 0 ? p.qs.length : vaga
  perg.fim = perg.fim || perg.n === p.qs.length
  pergPinta(foco)
}

const PERG_PRIMEIRO = '[aria-pressed=true], input:checked, [data-perg], [data-outra]'
function pergPega(k) {
  const p = info.pede
  if (!p || !p.qs || perg.id !== p.id || nos.get('pede').el.querySelector('.foi')) return
  const q = p.qs[perg.n]
  const r = pergPasso(perg.n)
  if (k === 'envia') return pergEntrega(p)
  if (k === 'volta' || /^em/.test(k)) {
    perg.n = k === 'volta' ? perg.n - 1 : Number(k.slice(2))
    pergFalta = false
    const vai = p.qs[perg.n], era = pergPasso(perg.n)
    return pergPinta(pergMinhas(vai, era) && !era.m.length ? '[data-outra]' : PERG_PRIMEIRO)
  }
  if (k === 'segue' && !pergTem(r)) return pergFalta = true, pergPinta(document.activeElement.matches('[data-outra]') ? '' : `[data-perg=${k}]`)
  if (k === 'segue') return pergMinhas(q, r) && pergUltima(p) ? pergEntrega(p) : pergAdiante(p, PERG_PRIMEIRO)
  if (k === 'decide') perg.r[perg.n] = { ...r, d: true }
  else perg.r[perg.n] = { t: r.t, m: !q.varias ? [+k] : r.m.includes(+k) ? r.m.filter(i => i !== +k) : [...r.m, +k].sort() }
  if (q.varias && k !== 'decide') return pergFalta = false, pergPinta(`[data-perg="${k}"]`)
  pergAdiante(p, PERG_PRIMEIRO)
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-perg]'); if (b) pergPega(b.dataset.perg) })
document.addEventListener('change', e => { if (e.target.dataset.perg) pergPega(e.target.dataset.perg) })
let pergMudou = false
const pergEscreve = e => {
  const p = info.pede, t = e.target
  if (!t.matches('[data-outra]') || !p || !p.qs || perg.id !== p.id) return
  const q = p.qs[perg.n], r = pergPasso(perg.n)
  pergMudou = pergMudou || pergFalta || !!r.d || (!q.varias && !!r.m.length)
  perg.r[perg.n] = { m: q.varias ? r.m : [], t: t.value }
  pergFalta = false
  salva({ perg })
  pergBotao(nos.get('pede').el)
  if (pergMudou && !e.isComposing) pergMudou = false, desenha()
  if (noFimDaTela()) $('rola').scrollTop = $('rola').scrollHeight
}
for (const ev of ['input', 'compositionend']) document.addEventListener(ev, pergEscreve)
document.addEventListener('keydown', e => {
  const t = e.target.closest('.perg [data-outra]')
  if (t && e.key === 'Enter' && !e.shiftKey && !e.isComposing) return e.preventDefault(), pergPega('segue')
  const l = /^Arrow(Up|Down)$/.test(e.key) && e.target.closest('.perg')
  if (!l || (t && (t.selectionStart !== t.selectionEnd || (e.key === 'ArrowUp' ? t.selectionStart : t.value.length - t.selectionEnd)))) return
  const bs = [...l.querySelectorAll('.coluna [data-perg], .coluna [data-op], [data-outra]')], i = bs.indexOf(e.target)
  if (i < 0) return
  e.preventDefault()
  bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
})

const PERG_DE_NOVO = 'Ainda não enviei: o Claude espera a resposta da pergunta. Para responder com este texto, aperte Enter de novo.'
function daCaixa(t) {
  const p = info.pede
  $('rola').scrollTop = $('rola').scrollHeight
  if (!t.trim() && !anexos.length) return false
  const q = p && p.livre && p.qs[perg.n]
  const nao = info.barrado ? 'Não enviei: o limite acabou. O que dá para fazer está aí em cima.'
    : nos.has('pede') && nos.get('pede').el.querySelector('.foi') ? 'Ainda não enviei: sua resposta está a caminho. Tente de novo em um instante.'
    : !p ? 'Ainda não enviei: ele parou para perguntar algo. Espere aparecer aqui.'
    : p.tipo === 'terminal' || p.so ? 'Não enviei: antes, responda o que ele pergunta no terminal.'
    : p.tipo !== 'pergunta' ? 'Não enviei: antes, responda o pedido aí em cima.'
    : !p.livre ? 'Não enviei: antes, escolha uma opção aí em cima.'
    : !q ? 'Não enviei: antes, confira e envie as respostas aí em cima.'
    : t !== $('txt').value || /^\/[^\s/\\<>]+(\s|$)/.test(t.trim()) ? 'Não enviei: um comando não serve de resposta. Responda a pergunta antes.'
    : naoFoi.textContent !== PERG_DE_NOVO ? PERG_DE_NOVO : ''
  if (nao) return avisaCaixa(nao), false
  const r = pergPasso(perg.n)
  perg.r[perg.n] = { m: q.varias ? r.m : [], t: [pergMinhas(q, r), t.trim(), ...anexos.map(a => a.arq)].filter(Boolean).join('\n') }
  anexos = []
  bandeja()
  pergAdiante(p)
  return true
}
