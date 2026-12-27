let volume = null
const REPOUSO = 700

function paradas(maior, ...dele) {
  const passo = maior > 200000 ? 50000 : 10000
  const fixas = [maior, ...dele.filter(n => n && n <= maior)]
  const l = Array.from({ length: Math.ceil((maior - 100000) / passo) }, (_, i) => 100000 + i * passo).filter(n => fixas.every(f => Math.abs(f - n) >= passo * 0.4))
  return [...new Set([...l, ...fixas])].sort((a, b) => a - b)
}
function sobreVolume(n, g, maior) {
  if (g.ctx > n) return ['Ela já passou disso: vai se resumir logo', 'alerta']
  return [n === maior ? 'Lembra o máximo. Cada resposta gasta mais' : n <= 200000 ? 'Resume cedo e gasta menos' : n <= 350000 ? 'Equilíbrio entre lembrar e gastar' : n <= 600000 ? 'Lembra bastante. Bom para tarefa longa' : 'Lembra quase tudo e gasta mais', '']
}
const gastou = q => (q ? `<hr><dl class="custo"><dt>Gasto até aqui</dt><dd>${esc(q.total)}</dd>${q.ajudantes ? `<dt>Conversa</dt><dd>${esc(q.eu)}</dd><dt>Ajudantes</dt><dd>${esc(q.ajudantes)}</dd>` : ''}</dl><p>Preço de tabela. No plano mensal você não paga isso.</p>` + comecou(q.inicio) : '')
const PARTES = { regras: 'Suas instruções', conectores: 'Conectores', habilidades: 'Habilidades e ajudantes', resto: 'Claude Code e seu primeiro pedido' }
function comecou(i) {
  if (!i) return ''
  const l = Object.entries(i.partes || {}).filter(([, n]) => n >= 500).sort((a, b) => b[1] - a[1]), p = i.partes || {}
  const enxuga = p.conectores >= 5000 ? item('data-manda="/mcp"', 'Desligar conectores que não uso', 'Vale nas próximas conversas') : p.regras >= 8000 ? '<p>Para gastar menos, deixe no CLAUDE.md só o que vale sempre.</p>' : ''
  return `<hr><dl class="custo"><dt>Já começou com</dt><dd>${mil(i.total)}</dd>${l.map(([k, n]) => `<dt>${PARTES[k]}</dt><dd>${mil(n)}</dd>`).join('')}</dl><p>O Claude relê isso a cada passo.</p>${enxuga}`
}
function menuContexto() {
  const g = gasto || {}
  const resumir = item('data-manda="/compact"', 'Resumir agora', '', `tem ${mil(g.ctx || 0)}`)
  if (info.velha) return '<h2>Contexto</h2>' + resumir + '<p>Para escolher o limite por aqui, atualize o Claude.</p>' + gastou(g.custo)
  const at = g.teto || g.padrao || 0
  const maior = !/haiku-(4|5-[0-4])/i.test((info.ajuste || {}).modelo || '') && Math.max(g.padrao || 0, at, g.ctx || 0) > 167000 ? 967000 : 167000
  const l = paradas(maior, g.padrao, at)
  volume = { l, maior, n: at, foi: at }
  return `<h2>Até onde esta conversa cresce</h2><div class="vol" style="--n:${l.length}"><p><output></output><button type="button" data-padrao="${g.padrao || ''}"></button></p>
<div class="pista"><span aria-hidden="true">${l.map((n, i) => `<i style="--h:${Math.round(18 + (82 * i) / (l.length - 1))}%"></i>`).join('')}</span><b></b><input type="range" min="0" max="${l.length - 1}" value="${Math.max(0, l.indexOf(at))}" aria-label="Até onde esta conversa cresce"></div>
<p class="pontas"><span>${mil(l[0])}</span><span>${maior > 200000 ? '1M' : mil(maior)}</span></p><small></small></div>${g.ctx ? '<hr>' + resumir : ''}${['busy', 'shell'].includes(info.status) ? `<p>Vale na hora, sem parar o trabalho.${info.nuvem ? ' As suas conversas na nuvem passam a usar esse tamanho também.' : ''}</p>` : ''}${gastou(g.custo)}`
}
function pintaVolume() {
  const v = $('menu').querySelector('.vol')
  if (!v) return
  const { l, n, maior } = volume, g = gasto || {}, i = l.indexOf(n)
  const [diz, cor] = sobreVolume(n, g, maior)
  v.style.setProperty('--p', (100 * i) / (l.length - 1) + '%')
  v.querySelector('output').textContent = mil(n)
  v.querySelectorAll('.pista i').forEach((b, k) => b.classList.toggle('on', k <= i))
  const b = v.querySelector('[data-padrao]')
  b.disabled = n === g.padrao || !g.padrao
  b.textContent = !g.padrao ? '' : n === g.padrao ? 'padrão da conta' : `voltar ao padrão, ${mil(g.padrao)}`
  const s = v.querySelector('small')
  s.textContent = diz
  s.className = cor
  v.querySelector('input').setAttribute('aria-valuetext', `${mil(n)}. ${diz}`)
}
function mandaVolume() {
  if (!volume) return
  clearTimeout(volume.sai)
  if (volume.n === volume.foi) return
  volume.foi = volume.n
  vs.postMessage({ tipo: 'troca', contexto: volume.n })
}
function escolheVolume(n) {
  clearTimeout(volume.sai)
  volume.n = n
  volume.sai = setTimeout(mandaVolume, REPOUSO)
  pintaVolume()
}
$('menu').addEventListener('input', e => { if (e.target.type === 'range') escolheVolume(volume.l[e.target.value]) })
$('menu').addEventListener('click', e => {
  const b = e.target.closest('[data-padrao]')
  if (!b) return
  e.stopImmediatePropagation()
  const n = Number(b.dataset.padrao)
  const r = $('menu').querySelector('input')
  r.value = volume.l.indexOf(n)
  r.focus()
  escolheVolume(n)
}, true)
