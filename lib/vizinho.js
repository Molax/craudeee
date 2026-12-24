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
const donos = (noPath, wsl) => {
  const l = noPath.map(p => /^(.*[\\/][a-z][\\/]Users[\\/][^\\/]+)[\\/]AppData[\\/]/.exec(p)).filter(Boolean).map(x => x[1])
  if (l.length) return l
  try {
    const casas = fs.readdirSync(wsl, { withFileTypes: true }).filter(u => u.isDirectory() && !/^(Public|Default)$/i.test(u.name)).map(u => path.join(wsl, u.name)).filter(u => fs.existsSync(path.join(u, 'AppData/Local')))
    return casas.length === 1 ? casas : []
  } catch {
    return []
  }
}
const existem = l => [...new Set(l)].filter(f => fs.existsSync(f))

function lembra(lugares) {
  let onde = { em: 0 }
  return ja => {
    if (ja || Date.now() - onde.em >= 300000) onde = { em: Date.now(), l: lugares() }
    return onde.l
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
  return {
    acabou: dir => lendo.get(dir),
    cru: dir => json(path.join(dir, nome)) || {},
    esquece: dir => fs.rmSync(path.join(dir, nome), { force: true }),
    ve(dir, agora, de_novo, le) {
      const arq = path.join(dir, nome), d = json(arq) || {}, faz = agora - (d.t || 0)
      const grava = o => (fs.mkdirSync(dir, { recursive: true }), fs.writeFileSync(arq + '.tmp', JSON.stringify(o)), fs.renameSync(arq + '.tmp', arq))
      if (!lendo.has(dir) && (faz > parado || (faz > ENTRE_S && de_novo(d)))) lendo.set(dir, le(d, grava).catch(e => console.error('craude', e.message)).finally(() => lendo.delete(dir)))
      return d
    },
  }
}

module.exports = { num, doWsl, doPath, donos, existem, lembra, porTras, roda, guarda }
