let voltando
const VOLTA = '<svg viewBox="0 0 16 16"><path d="M5.5 3 2.5 6l3 3M2.5 6h7a3.7 3.7 0 0 1 0 7.4H7"/></svg>'
const botaoVoltar = i => (i.uuid ? `<button class="ic voltar" data-voltar="${i.n}" aria-label="Voltar para aqui" title="Voltar para aqui">${VOLTA}</button>` : '')

function cartaoVoltar(i) {
  if (voltando.indo) return '<section class="ler quer" role="status"><strong class="rot">Voltando…</strong><p>Leva alguns segundos.</p></section>'
  const depois = itens.filter(x => x.n > i.n)
  const mais = depois.filter(x => x.k === 'voce').length
  const arqs = [...new Set(depois.filter(x => x.k === 'passo' && x.grupo === 'edição' && !(resultados.get(x.id) || { erro: true }).erro).map(x => x.nome))]
  const saem = mais ? `Saem ${mais + 1} mensagens suas` : 'Sai esta mensagem'
  const nomes = arqs.slice(0, 3).join(', ') + (arqs.length > 3 ? ` e mais ${arqs.length - 3}` : '')
  const op = (oque, nome, sobre) => `<button data-volta="${oque}"><b>${nome}</b><span>${esc(sobre)}</span></button>`
  return '<section class="ler quer"><strong class="rot">Voltar para antes desta mensagem</strong>'
    + (arqs.length
      ? `<div class="ops coluna">${op('tudo', 'Conversa e arquivos', `${saem} e desfaz ${nomes}`)}${op('conversa', 'Só a conversa', `${saem}, os arquivos ficam`)}${op('arquivos', 'Só os arquivos', `Desfaz ${nomes}, a conversa fica`)}</div><p class="orig">Nos arquivos, o que você mudou depois também se perde. Mudança feita por comando pode não voltar.</p>`
      : `<p>${saem}, com as respostas. Nenhum arquivo muda.</p>`)
    + `<div class="ops">${arqs.length ? '' : '<button class="cheio" data-volta="conversa">Voltar</button>'}<button data-volta="">Deixar como está</button></div></section>`
}

function abreVoltar(n) {
  const era = voltando && voltando.n
  voltando = n === undefined ? undefined : { n, uuid: itens.find(i => i.n === n).uuid }
  desenha()
  const b = document.querySelector(n === undefined ? `[data-voltar="${era}"]` : '[data-volta]')
  if (!b) return
  b.focus({ preventScroll: true })
  if (n !== undefined) b.closest('section').scrollIntoView({ block: 'nearest' })
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-voltar], [data-volta]')
  if (!b) return
  if (b.dataset.voltar) return abreVoltar(voltando && voltando.n === Number(b.dataset.voltar) ? undefined : Number(b.dataset.voltar))
  if (!b.dataset.volta) return abreVoltar()
  voltando.indo = true
  desenha()
  vs.postMessage({ tipo: 'voltar', uuid: voltando.uuid, oque: b.dataset.volta })
})
document.addEventListener('keydown', e => { if (e.key === 'Escape' && voltando && !voltando.indo && e.target.closest('[data-volta], [data-voltar]')) abreVoltar() })
addEventListener('message', ({ data: m }) => {
  if (m.t !== 'voltou') return
  voltando = undefined
  desenha()
  $('txt').focus()
})
