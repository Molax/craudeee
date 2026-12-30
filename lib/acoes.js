// O que cada conversa está fazendo e o ícone animado dela na aba. Os desenhos ficam em media/desenhos.js.
const fs = require('fs')
const path = require('path')
const { createHash } = require('crypto')
const MV = require('../media/desenhos')
const { selo: original } = require('./varias')

const VERSAO = createHash('md5').update(JSON.stringify(MV.desenhos) + MV.css).digest('hex').slice(0, 8) // mudou um desenho: os guardados em disco não servem

const DE = { comando: 'comando', 'edição': 'edita', leitura: 'le', busca: 'le', pesquisa: 'web', ajudante: 'ajudante', 'outra ação': 'outra', pergunta: 'pede' }

// O que a conversa está fazendo agora: o último passo sem resultado; sem nenhum, está pensando.
function acaoDe(itens) {
  const prontos = new Set()
  for (let i = itens.length - 1; i >= 0; i--) {
    const x = itens[i]
    if (x.k === 'voce') break
    if (x.k === 'res') prontos.add(x.id)
    else if (x.k === 'passo' && !prontos.has(x.id)) return DE[x.grupo] || 'outra'
  }
  return 'pensa'
}

function selo(pasta, conta, g) {
  const { cor } = conta || {}, { daltonico, estado = '', acao } = g || {}
  const qual = estado === 'busy' ? (MV.desenhos[acao] ? acao : 'pensa') : estado
  // Parada, ou modo daltônico com mais de uma conta (a letra faz falta): o ícone de sempre.
  if (!MV.desenhos[qual] || (cor && daltonico)) return original(pasta, conta, g)
  const arq = path.join(pasta, `acao-${VERSAO}-${qual}-${cor ? cor.slice(1) : 'so'}.svg`)
  if (!fs.existsSync(arq)) {
    fs.mkdirSync(pasta, { recursive: true })
    fs.writeFileSync(arq, MV.svg(qual, { estilo: MV.css, extra: cor ? `<rect y="3" width="1.4" height="10" rx=".7" fill="${cor}"/>` : '' }))
  }
  return arq
}

module.exports = { selo, acaoDe }
