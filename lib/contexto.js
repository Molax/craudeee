const fs = require('fs')
const path = require('path')
const { jsonFixo } = require('./contas')

const FOLGA = 33000
const MAX = 300
const PADRAO = 250000
const DO_CLI = 400000
const LIGADO = /^(1|true|yes|on)$/i

const arq = dir => path.join(dir, 'contexto.json')
const le = (dir, sid) => (jsonFixo(arq(dir)) || {})[sid]

function grava(dir, sid, n) {
  let d = {}
  try {
    d = JSON.parse(fs.readFileSync(arq(dir), 'utf8'))
  } catch {
  }
  if (d[sid] === n) return
  delete d[sid]
  d = Object.fromEntries([...Object.entries(d), [sid, n]].slice(-MAX))
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(arq(dir) + '.' + process.pid, JSON.stringify(d))
  fs.renameSync(arq(dir) + '.' + process.pid, arq(dir))
}

function nosso(cfg, modelo, ctx = 0, env = process.env) {
  if (!modelo || ctx > PADRAO - 20000) return 0
  const s = jsonFixo(path.join(cfg, 'settings.json')) || {}
  const vale = n => (s.env || {})['CLAUDE_CODE_' + n] ?? env['CLAUDE_CODE_' + n]
  if (((s.modelSettings || {})[modelo] || {}).autoCompactWindow || vale('AUTO_COMPACT_WINDOW') || LIGADO.test(vale('DISABLE_1M_CONTEXT'))) return 0
  return require('./medidor').Medidor.prototype.teto(cfg, { modelo, ctx: 0, maior: 0 }) === DO_CLI - FOLGA ? PADRAO : 0
}

const deConta = cfg => path.join(cfg, 'settings.json')
const real = cfg => { try { return fs.realpathSync(deConta(cfg)) } catch (e) { return deConta(cfg) } }
const salvos = cfg => Object.fromEntries(Object.entries((jsonFixo(deConta(cfg)) || {}).modelSettings || {}).map(([id, m]) => [id, (m || {}).autoCompactWindow]))

function devolve(cfg, id, era, pus) {
  const arq = real(cfg)
  const novo = arq + '.craude-' + process.pid
  try {
    for (let n = 0; n < 3; n++) {
      const { mtimeMs, mode } = fs.statSync(arq)
      const s = JSON.parse(fs.readFileSync(arq, 'utf8'))
      const m = (s.modelSettings || {})[id]
      if (!m || m.autoCompactWindow !== pus) return true
      if (era === undefined) delete m.autoCompactWindow
      else m.autoCompactWindow = era
      if (!Object.keys(m).length) delete s.modelSettings[id]
      if (!Object.keys(s.modelSettings).length) delete s.modelSettings
      fs.writeFileSync(novo, JSON.stringify(s, null, 2) + '\n', { mode: 0o600 })
      fs.chmodSync(novo, mode)
      if (fs.statSync(arq).mtimeMs === mtimeMs) return fs.renameSync(novo, arq), true
    }
    return false
  } finally {
    fs.rmSync(novo, { force: true })
  }
}

const RUIM = 'Esse tamanho não serve, nada foi mudado. Escreva de 100k a 1M, ou auto. Ex.: /autocompact 500k'
const k = n => (n >= 1e6 ? n / 1e6 + 'M' : Math.round(n / 1000) + 'k')
const num = t => parseFloat(t) * ({ k: 1e3, m: 1e6 }[t.slice(-1).toLowerCase()] || 1)

function tamanho(txt) {
  const [, t] = /^\/autocompact\s+(\S[\s\S]*?)\s*$/.exec(txt) || []
  if (!t || /^auto$/i.test(t)) return t && 'auto'
  if (!/^\d+[km]?$/i.test(t)) return null
  const n = num(t)
  return n >= 100000 ? n : n >= 100 && n <= 1000 ? n * 1000 : null
}

const frase = (n, nome, auto) => `Tamanho ${auto ? 'automático' : k(n)}: ${n ? `a conversa se resume perto de ${k(n - FOLGA)}` : 'o Claude escolhe quando resumir'}. Vale também para as próximas desta conta com ${nome ? 'o ' + nome : 'esse modelo'}.`

function dita(s) {
  const [, nome, auto, n, max] = /^Auto-compact window for (.+?) set to (auto)?(?: ?\(?([\d.]+[km]?) tokens\)?)?(?: \(capped to model limit of ([\d.]+[km]?)\))?/.exec(s) || []
  const vale = n && num(max || n)
  if (auto || vale) return [{ k: 'troca', janela: auto ? 'auto' : vale }, { k: 'aviso', txt: frase(vale, nome, auto) }]
  if (/^Auto-compact window for .+ unchanged/.test(s)) return []
  if (/^Couldn't parse .*Expected 'auto'/.test(s)) return [{ k: 'aviso', txt: RUIM }]
  if (/^CLAUDE_CODE_AUTO_COMPACT_WINDOW is set/.test(s)) return [{ k: 'aviso', txt: 'Um ajuste fixo deste computador já escolhe esse tamanho. Nada mudou.' }]
}

module.exports = { FOLGA, PADRAO, RUIM, devolve, dita, frase, grava, k, le, nosso, real, salvos, tamanho }
