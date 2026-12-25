const fs = require('fs')
const path = require('path')
const { jsonFixo } = require('./contas')

const arq = dir => path.join(dir, 'painel.json')
const nomes = v => Array.isArray(v) && v.filter(x => typeof x === 'string').slice(0, 50)
const travas = t => { const l = Object.entries(t || {}).filter(([id, n]) => ['gemini', 'codex'].includes(id) && [25, 50, 75].includes(n)); return l.length > 0 && Object.fromEntries(l) }
const contam = t => { const l = Object.entries(t || {}).filter(x => typeof x[1] === 'boolean').slice(0, 50); return l.length > 0 && Object.fromEntries(l) }
const limpo = g => Object.fromEntries(Object.entries({ ordem: nomes(g.ordem), some: nomes(g.some), fora: nomes(g.fora), dobra: nomes(g.dobra), pausa: nomes(g.pausa), trava: travas(g.trava), conta: contam(g.conta), alto: Number.isFinite(g.alto) && Math.round(Math.min(85, Math.max(5, g.alto)) * 10) / 10, compacto: g.compacto === true, daltonico: g.daltonico === true, voz: g.voz === true }).filter(x => x[1]))
const le = dir => limpo(jsonFixo(arq(dir)) || {})

function grava(dir, g) {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(arq(dir) + '.tmp', JSON.stringify(limpo(g)))
  fs.renameSync(arq(dir) + '.tmp', arq(dir))
}
const cala = (dir, p) => { const g = le(dir); grava(dir, { ...g, some: [...new Set([...(g.some || []), p])] }) }
const troca = (dir, q) => grava(dir, { ...le(dir), [q]: !le(dir)[q] })

module.exports = { cala, grava, le, troca }
