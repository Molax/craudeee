const cp = require('child_process')

const MINIMA = '2.1.284'
const ATUAL = { v: '2.1.354', nome: 'Opus 5.6' }
const VALE_MS = 600000
const guarda = new Map()

const num = v => v.split('.').reduce((t, n) => t * 10000 + Number(n), 0)
const antiga = (v, desde = MINIMA) => !!v && num(v) < num(desde)

function versao(exe, args, env, agora = Date.now()) {
  const chave = JSON.stringify([exe, args])
  const g = guarda.get(chave)
  if (g && agora - g.t < VALE_MS) return g.p
  const p = new Promise(ok => {
    cp.execFile(exe, args, { env, timeout: 8000, windowsHide: true }, (e, sai) => {
      const v = (String(sai).match(/(\d+\.\d+\.\d+)[^\n]*Claude Code/) || [])[1]
      const falta = !v && !!e && !e.killed && (e.code === 127 || e.code === 9009 || (process.platform === 'win32' && e.code === 1))
      if (!v) guarda.delete(chave)
      ok(v ? { v } : falta ? { falta } : {})
    })
  })
  guarda.set(chave, { t: agora, p })
  return p
}

const esquece = () => guarda.clear()

module.exports = { ATUAL, MINIMA, antiga, esquece, versao }
