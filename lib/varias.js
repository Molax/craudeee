const fs = require('fs')
const path = require('path')
const { BASE, apelido, json, login } = require('./contas')
const gosto = require('./gosto')
const edicao = require('./edicao')

const CORES = { roxo: '#7b55a8', agua: '#1f7a7a', rosa: '#a8487a', laranja: '#a85a24', dourado: '#8a6d2f', azul: '#2f6db5', verde: '#3a7d4e', vermelho: '#a84242' }
const FIRMES = { roxo: '#5e4885', agua: '#127977', rosa: '#4f243f', laranja: '#7d4917', dourado: '#727057', azul: '#172569', verde: '#364d3d', vermelho: '#660517' }
const letra = nome => (/(\d)\D*$/.exec(nome) || [])[1] || (String(nome).trim()[0] || '?').toUpperCase()

function cores(dir, estado, fixas = {}) {
  const contas = Object.values(estado.contas)
  const arq = path.join(dir, 'cores.json')
  const antes = json(arq) || {}
  const tem = { ...antes }
  const dela = new Set()
  const { daltonico } = gosto.le(dir)
  const uma = contas.filter(c => !c.saiu || (c.agentes || []).some(a => a.tipo === 'conversa')).length < 2
  for (const [cfg, id] of Object.entries(estado.mapa)) {
    const cor = fixas[path.basename(cfg).replace(/^\.claude[-_.]?/, '') || 'principal']
    if (CORES[cor]) dela.add(id), (tem[id] = cor)
  }
  for (const c of contas) {
    if (!CORES[tem[c.id]]) {
      const usadas = new Set(contas.map(o => tem[o.id]))
      tem[c.id] = Object.keys(CORES).find(n => !usadas.has(n)) || Object.keys(CORES)[Object.keys(tem).length % 8]
    }
    const cor = (daltonico && !dela.has(c.id) ? FIRMES : CORES)[tem[c.id]]
    Object.assign(c, uma ? { tom: cor } : { cor }, { letra: letra(c.nome) })
  }
  if (JSON.stringify(tem) !== JSON.stringify(antes)) fs.writeFileSync(arq, JSON.stringify(tem))
}

const CHEIO = { false: ['#4fae74', '#d9a521', '#d95c4c'], true: ['#3fae92', '#d9b62f', '#a8432f'] }
const DESENHO = () => fs.readFileSync(path.join(__dirname, '..', 'media', 'icone.svg'), 'utf8').replace(/^<svg /, '<svg x="X" y="0" ').replace(/(width|height)="24"/g, '$1="L"').replaceAll('currentColor', '#8f969f')
const CANTO = { pede: ['M12 0.4 15.8 7H8.2z', 1], pronta: ['M12.4 0.4a3.2 3.2 0 1 0 .01 0z', 0], erro: ['M9.4 .6h6v6h-6z', 2] }
const gira = (cor, l) => `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><style>.g{transform-origin:8px 8px;animation:g 1.6s steps(8) infinite}@keyframes g{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.g{animation:none}}</style><g fill="none" stroke-width="2.4"><circle cx="8" cy="8" r="6.6" stroke="#808080" stroke-opacity=".4"/><path class="g" d="M8 1.4A6.6 6.6 0 0 1 13.72 11.3" stroke="${cor}" stroke-linecap="round"/></g>${l ? `<text x="8" y="11" fill="#8f969f" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="8.5" font-weight="700" text-anchor="middle">${l}</text>` : ''}</svg>`
function selo(pasta, { cor, letra: l = '' } = {}, { ctx, teto, daltonico, estado = '' } = {}) {
  const passo = teto > 0 ? Math.min(20, Math.max(ctx > 0 ? 1 : 0, Math.floor((20 * (ctx || 0)) / teto))) : -1
  const de = cor ? `${cor.slice(1)}-${l.codePointAt(0)}` : 'so', cores = CHEIO[!!daltonico]
  const arq = path.join(pasta, estado === 'busy' ? `aba-${de}-busy.svg` : `${estado ? 'aba' : 'conta'}-${de}${passo < 0 ? '' : `-${passo}`}${daltonico && (estado || passo >= 0) ? 'd' : ''}${estado && '-' + estado}.svg`)
  if (!fs.existsSync(arq)) {
    fs.mkdirSync(pasta, { recursive: true })
    const txt = l.replace(/[&<>]/g, c => '&#' + c.charCodeAt(0) + ';'), so = passo < 0
    if (estado === 'busy') return fs.writeFileSync(arq, gira(cor || '#5b9bd5', txt)), arq
    const canto = CANTO[estado] ? `<path d="${CANTO[estado][0]}" fill="${cores[CANTO[estado][1]]}" stroke="#1e1e1e" stroke-width=".8"/>` : ''
    const barra = so ? '' : `<rect y="13" width="16" height="3" rx="1.5" fill="#808080" fill-opacity=".5"/>${passo ? `<rect y="13" width="${Math.max(3, (passo * 8) / 10)}" height="3" rx="1.5" fill="${cores[passo >= 17 ? 2 : passo >= 12 ? 1 : 0]}"/>` : ''}`
    fs.writeFileSync(arq, `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">${!cor ? DESENHO().replace('"X"', so ? '"0"' : '"2"').replace(/"L"/g, so ? '"16"' : '"12"') : `<rect width="16" height="${so ? 16 : 12}" rx="${so ? 4 : 3}" fill="${cor}"/><text x="${canto ? 4.6 : 8}" y="${so ? 12.2 : 9.7}" fill="#fff" font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="${canto ? 9.5 : so ? 12 : 10.5}" font-weight="700" text-anchor="middle">${txt}</text>`}${barra}${canto}</svg>`)
  }
  return arq
}

function tira({ contas }, fora = []) {
  for (const id of fora) if (contas[id] && Object.values(contas).some(o => o.soma && !o.saiu && o.id !== id)) contas[id].saiu = true
}

function completa(estado, pastas) {
  for (const cfg of pastas) {
    const { chave, id } = estado.mapa[cfg] ? {} : login(cfg)
    if (!chave) continue
    estado.mapa[cfg] = id
    estado.contas[id] = estado.contas[id] || { id, nome: apelido(cfg), email: '', soma: true, semLimite: true, chave, limite: null, min: 0, serie: Array(60).fill(0), agentes: [], avisos: [], sem_registro: 0 }
  }
}

const lista = (estado, minha) => Object.values(estado.contas).filter(c => (c.soma || c.id === minha) && !c.saiu)
const cheio = l => !!l && l.pct >= 100
const pode = c => !cheio(c.limite) && !cheio(c.cinco) && !(c.limite && c.limite.fora)

const SOBRA = 5
function primeira(contas, agora) {
  if (!edicao.completa) return undefined
  const boas = contas.filter(c => pode(c) && c.limite && c.limite.zera > agora && 100 - c.limite.pct >= SOBRA && !((c.previsao || {}).agora || {}).acaba)
  return boas.sort((a, b) => a.limite.zera - b.limite.zera)[0]
}

const livres = (estado, minha) => !edicao.completa ? lista(estado, minha).filter(c => !(c.limite && c.limite.fora)) : lista(estado, minha).filter(pode).sort((a, b) => ((a.limite && a.limite.zera) || Infinity) - ((b.limite && b.limite.zera) || Infinity) || 0)

function daVez(estado) {
  const c = edicao.completa && estado.contas[estado.vez]
  return c && c.soma && !c.saiu && !c.chave && pode(c) && pastaDe(estado.mapa, c.id) ? c : undefined
}

function nova(estado, minha, agora) {
  const c = estado.contas[minha]
  const l = livres(estado, minha)
  return c && (c.saiu || (edicao.completa && !pode(c))) ? primeira(l, agora) || l.find(o => !o.chave)   || (c.saiu ? lista(estado, minha).find(o => !o.chave) || lista(estado, minha)[0] : c) : c
}

function vazia(estado, cfg) {
  const c = estado.contas[estado.mapa[cfg]]
  return !!(edicao.completa && c && !pode(c))
}

function outra(estado, minha, agora) {
  if (!edicao.completa) return null
  const l = lista(estado, minha).filter(c => c.id !== minha && c.limite && pode(c) && !(c.cinco && c.cinco.pct >= 100 - SOBRA))
  const c = primeira(l, agora) || l.filter(o => o.limite.pct < 100 - SOBRA).sort((a, b) => a.limite.pct - b.limite.pct)[0]
  return c ? { cfg: pastaDe(estado.mapa, c.id), nome: c.nome, pct: Math.round(c.limite.pct) } : null
}

const pastaDe = (mapa, id) => Object.keys(mapa).filter(p => mapa[p] === id).sort((a, b) => (a === BASE) - (b === BASE))[0]

module.exports = { pode, CORES, FIRMES, completa, cores, daVez, letra, lista, livres, nova, outra, pastaDe, primeira, selo, tira, vazia }
