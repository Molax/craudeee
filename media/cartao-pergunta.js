let perg = { id: '', n: 0, r: [], fim: false }
let pergFalta = false
const PERG_DECIDA = 'Decida você: escolha o que achar melhor.'

const pergPasso = n => perg.r[n] || { m: [], t: '' }
const pergTem = r => !!(r && (r.m.length || r.t))
const pergResposta = (q, r) => (q.varias ? [...r.m.map(i => q.ops[i].nome), r.t].filter(Boolean) : r.t || q.ops[r.m[0]].nome)

function cartaoPergunta(p, op, term) {
  const casca = (t, lado, corpo) => `<section class="ler quer perg"><strong class="rot">${t}${lado ? `<span>${lado}</span>` : ''}</strong>${corpo}</section>`
  const fala = t => `<p>${linha(t).replace(/\n/g, '<br>')}</p>`
  if (p.so) return casca('Pergunta para você', p.qs.length > 1 ? `${p.qs.length} perguntas` : '', `${p.qs.map(q => fala(q.txt)).join('')}<p class="sub">Esta você responde no terminal.</p><div class="ops">${term}</div>`)
  if (perg.id !== p.id) {
    perg = guarda.perg && guarda.perg.id === p.id ? guarda.perg : { id: p.id, n: 0, r: [], fim: false }
    pergFalta = false
  }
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
  const escreve = !p.livre ? '' : !ops ? 'Escreva sua resposta na caixa de baixo.' : q.varias ? 'Falta algo? Escreva na caixa de baixo: vai junto com o que você marcou.' : 'Ou escreva sua resposta na caixa de baixo.'
  const segue = umSo || !(q.varias || pergTem(r)) ? '' : bt('segue', varios ? 'Continuar' : 'Responder', 'cheio')
  return casca('Pergunta para você', varios ? `${perg.n + 1} de ${p.qs.length}` : '',
    `${fala(q.txt)}<div class="ops coluna${q.ops.some(x => x.previa) ? ' lado' : ''}" role="group" aria-label="${esc(q.txt)}">${ops}${r.t ? linhaDe('t', r.t, 'Sua resposta', true) : ''}</div>${escreve ? `<p class="sub">${escreve}</p>` : ''}${pergFalta ? '<p class="sub falta" role="alert">Marque pelo menos uma ou escreva sua resposta.</p>' : ''}<div class="ops">${segue}${volta}${p.livre ? bt('decide', 'Decida por mim', 'leve') : ''}${term}</div>`)
}

const naoFoi = document.createElement('div')
naoFoi.id = 'naofoi'
naoFoi.setAttribute('role', 'status')
document.getElementById('form').before(naoFoi)
const avisaCaixa = t => { naoFoi.textContent = t }

let pergVez = ''
let pergVelho = ''
addEventListener('message', ({ data: m }) => {
  if (!m.info) return
  const p = m.info.status === 'waiting' && (m.info.pede || { tipo: 'nada' })
  const k = p ? p.id || p.tipo : ''
  if (k === pergVez) return
  pergVez = k
  pergVelho = $('txt').value.trim() || anexos.length ? k : ''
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
  nos.get('pede').el.firstChild.classList.add('foi')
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

const PERG_PRIMEIRO = '[aria-pressed=true], input:checked, [data-perg]'
function pergPega(k) {
  const p = info.pede
  if (!p || !p.qs || perg.id !== p.id) return
  const q = p.qs[perg.n]
  const r = pergPasso(perg.n)
  if (k === 'envia') return pergEntrega(p)
  if (k === 'volta' || /^em/.test(k)) {
    perg.n = k === 'volta' ? perg.n - 1 : Number(k.slice(2))
    pergFalta = false
    return pergPinta(PERG_PRIMEIRO)
  }
  if (k === 'segue') return pergTem(r) ? pergAdiante(p, PERG_PRIMEIRO) : (pergFalta = true, pergPinta(`[data-perg=${k}]`))
  if (k === 'decide') perg.r[perg.n] = { m: [], t: PERG_DECIDA }
  else if (k === 't') perg.r[perg.n] = { ...r, t: q.varias ? '' : r.t }
  else perg.r[perg.n] = q.varias ? { ...r, m: r.m.includes(+k) ? r.m.filter(i => i !== +k) : [...r.m, +k].sort() } : { m: [+k], t: '' }
  if (q.varias && k !== 'decide') return pergFalta = false, pergPinta(`[data-perg="${k}"]`)
  pergAdiante(p, PERG_PRIMEIRO)
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-perg]'); if (b) pergPega(b.dataset.perg) })
document.addEventListener('change', e => { if (e.target.dataset.perg) pergPega(e.target.dataset.perg) })
document.addEventListener('keydown', e => {
  const l = /^Arrow(Up|Down)$/.test(e.key) && e.target.closest('.perg .coluna')
  if (!l) return
  e.preventDefault()
  const bs = [...l.querySelectorAll('[data-perg], [data-op]')]
  bs[(bs.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length].focus()
})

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
    : pergVelho === p.id ? 'O Claude fez uma pergunta. Aperte Enter de novo para mandar este texto como resposta.' : ''
  if (pergVelho === (p && p.id)) pergVelho = ''
  if (nao) return avisaCaixa(nao), false
  perg.r[perg.n] = { m: q.varias ? pergPasso(perg.n).m : [], t: [t.trim(), ...anexos.map(a => a.arq)].filter(Boolean).join('\n') }
  anexos = []
  bandeja()
  pergAdiante(p)
  return true
}
