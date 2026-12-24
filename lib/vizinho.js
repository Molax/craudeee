const cp = require('child_process')
const fs = require('fs')
const path = require('path')
const { json } = require('./contas')

const PARADO_S = 6 * 3600
const ENTRE_S = 120

const num = v => v.split('.').reduce((t, x) => t * 1000 + (parseInt(x, 10) || 0), 0)
const interop = () => /microsoft/i.test(require('os').release()) && ['WSLInterop', 'WSLInterop-late'].some(n => fs.existsSync('/proc/sys/fs/binfmt_misc/' + n))
const doWsl = plat => (plat === 'linux' && interop() ? '/mnt/c/Users' : '')
const doPath = env => (env.PATH || '').split(path.delimiter).filter(Boolean)
const ha = f => fs.promises.access(f).then(() => true, () => false)
const quais = async (l, f) => { const r = await Promise.all(l.map(f)); return l.filter((_, i) => r[i]) }
const donos = async (noPath, wsl) => {
  const l = noPath.map(p => /^(.*[\\/][a-z][\\/]Users[\\/][^\\/]+)[\\/]AppData[\\/]/.exec(p)).filter(Boolean).map(x => x[1])
  if (l.length) return l
  try {
    const pastas = (await fs.promises.readdir(wsl, { withFileTypes: true })).filter(u => u.isDirectory() && !/^(Public|Default)$/i.test(u.name)).map(u => path.join(wsl, u.name))
    const casas = await quais(pastas, u => ha(path.join(u, 'AppData/Local')))
    return casas.length === 1 ? casas : []
  } catch {
    return []
  }
}
const existem = l => quais([...new Set(l)], ha)

function lembra(lugares) {
  let em = 0, l, indo
  const vai = () => (indo = indo || ((em = Date.now()), lugares().then(x => { l = x }, e => console.error('craude', e.message)).finally(() => { indo = undefined })))
  return (ja, antes = () => {}) => {
    if (ja) return Promise.resolve(indo).then(vai).then(() => l || [])
    if (Date.now() - em >= 300000) vai()
    return l || [antes()].filter(f => f && fs.existsSync(f))
  }
}

function porTras(exe, plat, nome) {
  if (plat !== 'linux') return ''
  if (/\.exe$/i.test(exe)) return exe
  try {
    const b = Buffer.alloc(2000), f = fs.openSync(exe, 'r'), n = fs.readSync(f, b)
    fs.closeSync(f)
    const t = b.toString('utf8', 0, n)
    return t.startsWith('#!') ? (new RegExp(`[^\\s"']*${nome}\\.exe`).exec(t) || [''])[0] : ''
  } catch {
    return ''
  }
}

const roda = (exe, args, cwd, prazo) => new Promise((ok, mal) => {
  const cmd = /\.cmd$/i.test(exe)
  cp.execFile(cmd ? `"${exe}"` : exe, args, { cwd, timeout: prazo, windowsHide: true, encoding: 'utf8', shell: cmd }, (e, txt) => (e ? mal(e) : ok(txt))).stdin.end()
})

function guarda(nome, parado = PARADO_S) {
  const lendo = new Map()
  const olhou = new Map()
  const mudou = (dir, agora) => { const s = agora - (olhou.get(dir) || 0); return (s >= 15 || s < 0) && !!olhou.set(dir, agora) }
  return {
    acabou: dir => lendo.get(dir),
    cru: dir => json(path.join(dir, nome)) || {},
    esquece: dir => fs.rmSync(path.join(dir, nome), { force: true }),
    ve(dir, agora, de_novo, le) {
      const arq = path.join(dir, nome), d = json(arq) || {}, faz = agora - (d.t || 0)
      const grava = o => (fs.mkdirSync(dir, { recursive: true }), fs.writeFileSync(arq + '.tmp', JSON.stringify(o)), fs.renameSync(arq + '.tmp', arq))
      if (!lendo.has(dir) && (faz > parado || (faz > ENTRE_S && mudou(dir, agora) && de_novo(d)))) lendo.set(dir, le(d, grava).catch(e => console.error('craude', e.message)).finally(() => lendo.delete(dir)))
      return d
    },
  }
}

module.exports = { num, interop, doWsl, doPath, donos, existem, lembra, porTras, roda, guarda }
