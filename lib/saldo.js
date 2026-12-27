const fs = require('fs')
const path = require('path')
const { json } = require('./contas')
const { confere } = require('./deepseek')

const VIVO_S = 60
const PARADO_S = 600
const DOLAR_S = 6 * 3600
const DE_NOVO_S = 1800
const POUCO = 0.5

const arq = dir => path.join(dir, 'saldo.json')
const le = dir => { const x = json(arq(dir)) || {}; return { contas: x.contas || {}, dolar: x.dolar || {} } }
function grava(dir, muda) {
  const x = le(dir)
  muda(x)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(`${arq(dir)}.${process.pid}`, JSON.stringify(x))
  fs.renameSync(`${arq(dir)}.${process.pid}`, arq(dir))
}

const dia = t => new Date(t * 1000).toDateString()
const mdy = t => new Date(t * 1000).toISOString().replace(/^(\d+)-(\d+)-(\d+).*/, '$2-$3-$1')

async function dolar(agora, busca = fetch) {
  try {
    const r = await busca(`https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial='${mdy(agora - 12 * 86400)}'&@dataFinalCotacao='${mdy(agora)}'&$top=1&$orderby=dataHoraCotacao%20desc&$format=json&$select=cotacaoVenda,dataHoraCotacao`, { signal: AbortSignal.timeout(15000) })
    const [x] = r.ok ? (await r.json()).value : []
    return x && x.cotacaoVenda > 0 ? { vale: x.cotacaoVenda, de: String(x.dataHoraCotacao).slice(8, 10) + '/' + String(x.dataHoraCotacao).slice(5, 7) } : undefined
  } catch {}
}

async function passo(dir, l, agora, busca) {
  if (!l.length) return false
  const x = le(dir)
  const vez = l.filter(c => agora - ((x.contas[c.id] || {}).t || 0) >= (c.vivo ? VIVO_S : PARADO_S))
  const cambio = agora - (x.dolar.t || 0) >= DOLAR_S
  if (!vez.length && !cambio) return false
  grava(dir, y => { for (const c of vez) y.contas[c.id] = { ...y.contas[c.id], t: agora }; if (cambio) y.dolar.t = agora - DOLAR_S + DE_NOVO_S })
  const [d, ...s] = await Promise.all([cambio && dolar(agora, busca), ...vez.map(c => confere(((json(path.join(c.cfg, 'settings.json')) || {}).env || {}).ANTHROPIC_AUTH_TOKEN || '', busca))])
  grava(dir, y => {
    if (d) y.dolar = { ...d, t: agora }
    vez.forEach((c, i) => {
      const r = s[i], era = y.contas[c.id] || {}
      if (r.nega) y.contas[c.id] = { ...era, nega: true }
      if (!r.ok || r.valor === undefined) return
      const novo = era.valor === undefined || era.moeda !== r.moeda, hoje = !novo && era.dia === dia(agora)
      y.contas[c.id] = {
        t: era.t, valor: r.valor, moeda: r.moeda, dia: dia(agora), usou: (hoje ? era.usou : 0) + (novo ? 0 : Math.max(0, era.valor - r.valor)),
        ...(novo ? { desde: agora } : hoje && era.desde ? { desde: era.desde } : {}),
      }
    })
  })
  return true
}

async function cotacao(dir, agora = Date.now() / 1000, busca) {
  if (agora - (le(dir).dolar.t || 0) >= DOLAR_S) {
    grava(dir, y => (y.dolar.t = agora - DOLAR_S + DE_NOVO_S))
    const d = await dolar(agora, busca)
    if (d) grava(dir, y => (y.dolar = { ...d, t: agora }))
  }
  return le(dir).dolar
}

const esquece = (dir, id) => grava(dir, y => delete y.contas[id])

const SINAL = { USD: 'US$', CNY: '¥' }
const dinheiro = (sinal, v) => `${sinal}\u00a0${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function veste(dir, estado, agora) {
  const pagas = Object.values(estado.contas).filter(c => c.chave)
  if (!pagas.length) return
  const { contas, dolar } = le(dir)
  for (const c of pagas) {
    const x = contas[c.id]
    if (!x || (x.valor === undefined && !x.nega)) continue
    const real = x.moeda === 'USD' && dolar.vale, dele = v => dinheiro(SINAL[x.moeda] || x.moeda, v), diz = v => (real ? dinheiro('R$', v * dolar.vale) : dele(v))
    const usou = x.dia === dia(agora) && x.usou > 0.004 ? x.usou : 0
    const hora = x.desde && new Date(x.desde * 1000).getHours()
    c.saldo = x.nega ? { fim: 'Chave recusada', curto: 'chave recusada' } : {
      diz: diz(x.valor), fim: x.valor > 0 ? '' : 'Sem crédito', curto: x.valor > 0 ? '' : 'sem crédito', nivel: x.valor <= 0 ? 'grave' : x.valor < POUCO ? 'alerta' : '',
      gasto: usou ? `gastou ${diz(usou)} ${x.desde ? `desde ${hora}h` : 'hoje'}` : x.desde ? 'pago por uso' : 'nada gasto hoje',
      dica: `Saldo no ${c.chave}: ${dele(x.valor)}${real ? `. Dólar a ${dinheiro('R$', dolar.vale)}, do Banco Central em ${dolar.de}` : ''}`,
    }
  }
}

module.exports = { cotacao, dinheiro, dolar, esquece, passo, veste }
