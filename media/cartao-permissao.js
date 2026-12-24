const PEDIDO = { comando: 'rodar um comando', leitura: 'ler um arquivo', 'edição': 'mudar um arquivo', busca: 'procurar nos arquivos', pesquisa: 'abrir a internet', 'outra ação': 'usar uma ferramenta de fora' }
const CABEM = 14
const linhasDif = (de, para) => [...de.map(l => `<del>${esc(l) || ' '}</del>`), ...para.map(l => `<ins>${esc(l) || ' '}</ins>`)]

function oQueMuda(p) {
  const { de, para, novo, linhas, falta, nota } = p.dif
  const k = 'pede' + p.id
  const aberto = abertos.get(k)
  const resto = info.cwd && p.det.startsWith(info.cwd) ? p.det.slice(info.cwd.length) : ''
  const nome = esc(/^[\\/]/.test(resto) ? resto.slice(1) : p.det)
  const sobre = novo ? 'arquivo novo' + (linhas ? ', ' + plural(linhas, 'linha', 'linhas') : '') : nota || (de.length + para.length ? '' : 'o texto fica igual')
  const tira = aberto ? de.length : Math.min(de.length, Math.max(CABEM / 2, CABEM - para.length))
  const poe = aberto ? para.length : Math.min(para.length, CABEM - tira)
  const cabe = tira === de.length && poe === para.length
  const corpo = linhasDif(de.slice(0, tira), para.slice(0, poe)).join('')
  return `<p>${novo ? nome : `<a href="#" data-arq="${esc(encodeURIComponent(p.det))}">${nome}</a>`}${sobre ? ` <small>${esc(sobre)}</small>` : ''}</p>${corpo ? `<pre class="dif"${aberto ? ' tabindex="0" role="region" aria-label="O que muda"' : ''}>${corpo}</pre>` : ''}`
    + (!cabe || (aberto && de.length + para.length > CABEM) ? `<button class="vira" data-vira="${esc(k)}" aria-expanded="${!!aberto}">${aberto ? 'mostrar menos' : `mostrar tudo (${plural(de.length + para.length + falta, 'linha', 'linhas')})`}</button>` : '')
    + (falta && (aberto || cabe) ? `<small>E mais ${plural(falta, 'linha', 'linhas')}, no terminal.</small>` : '')
}

const naoDiz = p => (p.motivo && $('txt').value.trim() ? 'Não permitir e enviar o motivo' : 'Não permitir')
function motivo(op) {
  const t = op === 'nao' && info.pede && info.pede.motivo ? $('txt').value.trim() : ''
  if (!t) return undefined
  $('txt').value = ''
  $('txt').oninput()
  return t
}
document.addEventListener('input', () => {
  const b = info.pede && info.pede.motivo && document.querySelector('.pedeu [data-op="nao"]')
  if (b) b.textContent = naoDiz(info.pede)
})

function cartaoPermissao(p, op, term) {
  return `<section class="ler quer pedeu"><strong class="rot">O Claude pede para ${p.dif && p.dif.novo ? 'criar um arquivo' : PEDIDO[p.grupo] || 'fazer isto'}</strong>${p.dif ? oQueMuda(p) : `<p>${esc(p.nome)}</p>${p.det && p.det !== p.nome ? `<pre>${esc(p.det)}</pre>` : ''}`}<div class="ops">${op('sim', 'Permitir', 'cheio')}${p.sempre ? op('sempre', 'Permitir sempre', '') : ''}${op('nao', naoDiz(p), '')}${term}</div>${p.sempre ? `<p class="vale">${esc(p.sempre)}</p>` : ''}</section>`
}
