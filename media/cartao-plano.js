const SEGUE_PLANO = {
  bypassPermissions: 'ele faz tudo sozinho, sem perguntar',
  auto: 'ele faz sozinho e só pergunta no que é arriscado',
  acceptEdits: 'ele muda os arquivos sem perguntar. Antes de rodar comandos, pergunta',
}
const planoNaTela = () => (info.status === 'waiting' && info.pede && info.pede.tipo === 'plano' ? info.pede : null)
const lidoPlano = (titulo, txt, n) => `<article class="ler plano"><strong class="rot">${titulo}</strong>${md(txt)}</article>${n === undefined ? '' : `<div class="fim"><button class="ic" data-copia-md="${n}" aria-label="Copiar o plano" title="Copiar o plano">${COPIA}</button></div>`}`

function cartaoPlano(p, op, term) {
  const k = 'mais-plano'
  const mais = [
    p.ops[0] !== 'acceptEdits' && op('acceptEdits', '<b>Aprovar e mudar arquivos</b><span>Só pergunta antes de rodar comandos</span>', ''),
    p.arq && `<button data-arq="${esc(encodeURIComponent(p.arq))}"><b>Abrir para editar</b><span>Mude o texto, salve e aprove aqui</span></button>`,
  ].filter(Boolean).join('')
  return (p.dentro ? ''   : lidoPlano(p.mudou ? 'Plano com a sua mudança' : 'Plano', p.txt))
    + `<section class="ler quer aprova"><strong class="rot">O plano está pronto</strong><p>Se você aprovar, ${SEGUE_PLANO[p.ops[0]]}. Para mudar o plano, escreva na caixa aqui embaixo.</p>`
    + `<div class="ops">${op(p.ops[0], 'Aprovar e fazer', 'cheio')}${op('default', 'Aprovar e perguntar antes', '')}${op('para', 'Continuar planejando', '')}${term}</div>`
    + (mais ? `<details class="mais" data-k="${k}"${abertos.get(k) ? ' open' : ''}><summary>Mais opções</summary><div class="ops coluna">${mais}</div></details>` : '') + '</section>'
}

let planoDito = null
const mudaPlano = r => ((r.saida.match(/the user said:\n([\s\S]+)$/i) || [])[1] || '').trim()

function blocosPlano(i) {
  const r = resultados.get(i.id)
  const novo = itens.some(x => x.plano && x.n > i.n) || (planoNaTela() || {}).dentro === false
  const p = !r && !novo && (planoNaTela() || {}).dentro && planoNaTela()
  if (p && p.txt) i.txt = p.txt
  const disse = r && r.erro ? mudaPlano(r) : ''
  const velho = novo && !!r && r.erro
  const k = 't' + i.n
  const aberto = abertos.has(k) ? abertos.get(k) : tudo
  const titulo = r ? (!r.erro ? 'Plano aprovado' : disse ? 'Plano' : 'Plano não aprovado') : p && p.mudou ? 'Plano com a sua mudança' : 'Plano'
  const bloco = [k, guarda1(k, [titulo, velho, aberto, i.txt].join('|'), () => velho ? `<details class="trab" data-k="${k}"${aberto ? ' open' : ''}><summary>Plano anterior</summary>${lidoPlano('Plano anterior', i.txt, i.n)}</details>` : lidoPlano(titulo, i.txt, i.n))]
  return disse ? [bloco, ['v' + k, guarda1('v' + k, [abertos.get('v' + (i.n + 0.5)), vistasDe({ n: i.n + 0.5 })].join(), () => voce({ n: i.n + 0.5, txt: disse, imgs: 0 }))]] : [bloco]
}

function respostaDoPlano(r) {
  if (planoDito && planoDito.id === r.id) planoDito = null
  if (!r.plano && !r.erro) return
  const i = itens.find(x => x.plano && x.id === r.id)
  if (!i) return
  if (r.plano) i.txt = r.plano
}

let planoVisto = ''
function cuidaDoPlano(noFim) {
  const p = planoNaTela()
  const era = planoVisto
  planoVisto = p ? p.id : ''
  if (planoDito && (!p || p.id !== planoDito.id) && info.status !== 'waiting') planoDito = null
  globalThis.convite && convite()
  if (planoVisto === era || (p && !noFim)) return
  const rola = $('rola')
  const a = p && [...document.querySelectorAll('.plano')].at(-1)
  rola.scrollTop = a ? rola.scrollTop + a.getBoundingClientRect().top - rola.getBoundingClientRect().top - 12 : rola.scrollHeight
  rola.onscroll()
}
