const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')

const CASA = os.homedir()
const BASE = path.join(CASA, '.claude')

function json(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch {
    return undefined
  }
}

const guardados = new Map()
function jsonFixo(p, tira = x => x) {
  let m
  try {
    const f = fs.statSync(p)
    m = `${f.mtimeMs} ${f.size} ${f.ino}`
  } catch {
    return undefined
  }
  const g = guardados.get(p)
  if (g && g.m === m) return g.v
  const v = tira(json(p) || {})
  guardados.set(p, { m, v })
  return v
}

const limpos = new Map()
function limpa(p) {
  if (!limpos.has(p)) limpos.set(p, path.resolve(String(p).trim().replace(/^~(?=[\\/]|$)/, CASA)))
  return limpos.get(p)
}

const barra = p => (process.platform === 'linux' ? p : p.toLowerCase()).replace(/[\\/]$/, '') + path.sep
const dentro = (p, d) => barra(p).startsWith(barra(d))

function doLar() {
  try {
    return fs.readdirSync(CASA).filter(n => /^\.claude([-_.].+)?$/.test(n))
  } catch {
    return []
  }
}

function pastas(extras = []) {
  const todas = [...doLar().map(n => path.join(CASA, n)), process.env.CLAUDE_CONFIG_DIR, ...extras].filter(Boolean).map(limpa)
  return [...new Set(todas)].filter(p => fs.existsSync(path.join(p, 'projects')) || fs.existsSync(path.join(p, 'sessions')))
}

const CABE = 9
const apelido = p => path.basename(p).replace(/^\.claude[-_.]?/, '').slice(0, CABE)

function nomeRuim(txt, extras) {
  const n = txt.trim().normalize('NFC')
  if (!/^[\p{L}\p{N}][\p{L}\p{N}_-]*$/u.test(n)) return 'Use só letras, números e traço, sem espaço.'
  if ([...n].length > CABE) return `Use até ${CABE} letras.`
  return ['principal', ...[...doLar(), ...pastas(extras)].map(apelido)].some(x => x.normalize('NFC').toLowerCase() === n.toLowerCase()) ? 'Esse nome já está em uso. Escolha outro.' : ''
}

const deOutro = cfg => (/^https:\/\/api\.deepseek\.com(\/|$)/.test(((jsonFixo(path.join(cfg, 'settings.json')) || {}).env || {}).ANTHROPIC_BASE_URL || '') ? 'DeepSeek' : '')

function login(cfg) {
  const so = d => ({ o: d.oauthAccount && { accountUuid: d.oauthAccount.accountUuid, emailAddress: d.oauthAccount.emailAddress, tipo: String(d.oauthAccount.organizationType || '').replace(/^claude_/, '') }, custos: d.additionalModelCostsCache })
  const fora = cfg === BASE ? jsonFixo(path.join(CASA, '.claude.json'), so) : undefined
  const { o, custos } = fora || jsonFixo(path.join(cfg, '.claude.json'), so) || {}
  const chave = deOutro(cfg)
  return { chave, id: (o && !chave && o.accountUuid) || 'pasta:' + crypto.createHash('sha1').update(cfg).digest('hex').slice(0, 12), email: (o && !chave && o.emailAddress) || '', plano: !!o && !chave, tipo: (o && o.tipo) || '', custos: custos || {} }
}

function contas(extras) {
  const mapa = {}
  const por = {}
  for (const cfg of pastas(extras)) {
    const l = login(cfg)
    mapa[cfg] = l.id
    const c = (por[l.id] = por[l.id] || { ...l, pastas: [] })
    c.pastas.push(cfg)
  }
  const varias = Object.keys(por).length > 1
  for (const c of Object.values(por)) {
    const propria = c.pastas.find(p => p !== BASE)
    c.nome = !varias ? 'Sua conta' : propria ? apelido(propria) || 'conta' : 'principal'
  }
  return { mapa, por }
}

module.exports = { BASE, CASA, apelido, contas, dentro, doLar, json, jsonFixo, limpa, login, nomeRuim, pastas }
