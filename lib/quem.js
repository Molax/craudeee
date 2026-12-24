const fs = require('fs')
const path = require('path')
const { BASE, CASA, apelido, doLar, json, jsonFixo, login } = require('./contas')
const { vivo } = require('./leitor')

const arq = dir => path.join(dir, 'quem.json')
const chave = cfg => path.relative(CASA, cfg)
const igual = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase()
const de = cfg => (({ id, email, plano }) => (plano && email ? { id, email } : {}))(login(cfg))
const sabe = (dir, cfg) => ((jsonFixo(arq(dir)) || {})[chave(cfg)] || {}).email || ''

function grava(dir, muda) {
  const tem = json(arq(dir)) || {}
  muda(tem)
  fs.mkdirSync(dir, { recursive: true })
  const meia = `${arq(dir)}.${process.pid}`
  fs.writeFileSync(meia, JSON.stringify(tem))
  fs.renameSync(meia, arq(dir))
}

const dito = (dir, k) => path.join(dir, `quem-${encodeURIComponent(k)}.dito`)
function digo(dir, cfg, para) {
  const f = dito(dir, chave(cfg))
  try {
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') !== para) fs.rmSync(f)
    fs.writeFileSync(f, para, { flag: 'wx' })
    return true
  } catch {
    return false
  }
}

const havia = new Set()
function olha(dir, cfgs) {
  const tem = jsonFixo(arq(dir)) || {}
  const novos = [], mudou = []
  for (const cfg of cfgs) {
    const l = de(cfg), k = chave(cfg), { id, email, vai } = tem[k] || {}
    if (!l.id) continue
    if (!id || (id !== l.id && vai && igual(vai.email, l.email))) novos.push(cfg)
    else if (id === l.id) havia.delete(k) && fs.rmSync(dito(dir, k), { force: true })
    else if (!(vai && vivo(vai.pid))) havia.add(k), mudou.push({ k, cfg, de: email, para: l.email })
  }
  const foram = Object.keys(tem).filter(k => !cfgs.some(p => chave(p) === k) && !fs.existsSync(path.resolve(CASA, k)))
  if (novos.length || foram.length) grava(dir, t => { for (const p of novos) t[chave(p)] = de(p); for (const k of foram) delete t[k] })
  return mudou
}

function lembra(dir, cfg) {
  grava(dir, t => (t[chave(cfg)] = de(cfg)))
  fs.rmSync(dito(dir, chave(cfg)), { force: true })
}
const espera = (dir, cfg, quer) => grava(dir, t => (t[chave(cfg)] = { ...(t[chave(cfg)] || de(cfg)), vai: { email: quer, pid: process.pid } }))
const larga = (dir, cfg) => grava(dir, t => t[chave(cfg)] && delete t[chave(cfg)].vai)

function fala({ mapa, contas }, cfg) {
  if (Object.keys(mapa).length < 2) return 'a sua conta'
  if (cfg === BASE) return 'o Claude principal (extensão oficial)'
  const irmas = Object.keys(mapa).filter(p => p !== BASE && mapa[p] === mapa[cfg])
  const { nome } = (irmas.length < 2 && contas[mapa[cfg]]) || { nome: apelido(cfg) }
  return nome === 'Sua conta' ? 'a sua conta' : 'a ' + nome
}
const frase = (onde, { de, para }) => `${onde[0].toUpperCase()}${onde.slice(1)} mudou de ${de} para ${para}`

const conhecidos = (dir, cfgs) => [...new Map([...Object.values(json(arq(dir)) || {}), ...[...doLar().map(n => path.join(CASA, n)), ...cfgs].map(de)].filter(l => l.email).map(l => [l.email.toLowerCase(), l])).values()]

const serve = email => /^\w[\w.+'-]*@[\w-]+(\.[\w-]+)+$/.test(email || '')
const OUTRO = 'Outro e-mail'
async function pergunta(window, { title, nota, sao }) {
  const q = sao.length ? await window.showQuickPick([...sao.map(([label, description]) => ({ label, description })), { label: OUTRO }], { title, placeHolder: nota }) : { label: OUTRO }
  if (!q || q.label !== OUTRO) return q && q.label
  const txt = await window.showInputBox({ title, prompt: nota, placeHolder: 'nome@exemplo.com', validateInput: v => (v.trim() && !serve(v.trim()) ? 'Escreva o e-mail inteiro, como nome@exemplo.com.' : undefined) })
  return (txt || '').trim()
}

module.exports = { conhecidos, digo, espera, fala, frase, igual, larga, lembra, olha, pergunta, sabe, serve }
