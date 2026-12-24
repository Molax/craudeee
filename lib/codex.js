const cp = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { num, doWsl, doPath, donos, existem, lembra, porTras, roda: executa, guarda } = require('./vizinho')
const { comando } = require('./antigravity')

const MINIMA = '0.57.0'
const PRAZO = 15000
const lendo = guarda('codex.json', 3600)

const ler = p => { try { return fs.readdirSync(p) } catch { return [] } }
const lista = p => fs.promises.readdir(p).catch(() => [])
const SISTEMA = { linux: 'unknown-linux-musl', darwin: 'apple-darwin', win32: 'pc-windows-msvc' }
const nomeDe = plat => (plat === 'win32' ? 'codex.exe' : 'codex')

async function nativo(f, plat, arq, wsl) {
  let raiz
  try {
    const real = await fs.promises.realpath(f)
    if (/[\\/]bin[\\/]codex\.js$/.test(real)) raiz = path.dirname(path.dirname(real))
  } catch {
    return
  }
  const aoLado = path.join(path.dirname(f), 'node_modules', '@openai', 'codex')
  if (!raiz && (await existem([aoLado])).length) raiz = aoLado
  const l = []
  for (const p of raiz ? [plat, ...(wsl ? ['win32'] : [])] : []) {
    const pacote = `codex-${p}-${arq === 'arm64' ? 'arm64' : 'x64'}`, triplo = `${arq === 'arm64' ? 'aarch64' : 'x86_64'}-${SISTEMA[p]}`
    for (const base of [path.join(raiz, 'node_modules', '@openai', pacote), path.join(raiz, '..', pacote), raiz])
      l.push(...['bin', 'codex'].map(sub => path.join(base, 'vendor', triplo, sub, nomeDe(p))))
  }
  const [exe] = await existem(l)
  if (exe) return exe
  return /\.cmd$/i.test(f) ? undefined : f
}

const EDITOR = /^\.(vscode|vscodium|cursor|windsurf|devin|antigravity)(-[\w-]+)?$/
async function daExtensao(lar, plat) {
  const so = { linux: /^linux/, darwin: /^(macos|darwin)/, win32: /^windows/ }[plat]
  const cada = async (l, f) => (await Promise.all(l.map(f))).flat()
  const bins = await cada((await lista(lar)).filter(v => EDITOR.test(v)), async v => (await lista(path.join(lar, v, 'extensions'))).filter(n => /^openai\.chatgpt-/i.test(n)).map(n => [[n, path.join(lar, v, 'extensions', n, 'bin')]]).flat())
  return cada(bins.sort((a, b) => b[0].localeCompare(a[0], 'en', { numeric: true })), async ([, bin]) => (await lista(bin)).filter(s => so && so.test(s)).map(s => path.join(bin, s, nomeDe(plat))))
}

async function lugares({ plat = process.platform, env = process.env, casa = os.homedir(), wsl = doWsl(plat), arq = process.arch, sistema = ['/usr/local/bin', '/opt/homebrew/bin'] } = {}) {
  const win = plat === 'win32', noPath = doPath(env)
  const doWindows = async (lar, local = path.join(lar, 'AppData', 'Local'), roaming = path.join(lar, 'AppData', 'Roaming')) => [path.join(local, 'Programs', 'OpenAI', 'Codex', 'bin', 'codex.exe'), path.join(roaming, 'npm', 'codex.cmd'), ...(await daExtensao(lar, 'win32'))]
  const l = noPath.flatMap(p => (win ? ['codex.exe', 'codex.cmd'] : ['codex']).map(n => path.join(p, n)))
  if (win) l.push(...(await doWindows(casa, env.LOCALAPPDATA, env.APPDATA)))
  else {
    const nvm = path.join(casa, '.nvm', 'versions', 'node')
    const pastas = [path.join(casa, '.local', 'bin'), path.join(casa, '.npm-global', 'bin'), ...(await lista(nvm)).map(v => path.join(nvm, v, 'bin')), ...sistema]
    l.push(...pastas.map(p => path.join(p, 'codex')), ...(await daExtensao(casa, plat)))
  }
  if (wsl) l.push(...noPath.map(p => path.join(p, 'codex.exe')), ...(await Promise.all((await donos(noPath, wsl)).map(u => doWindows(u)))).flat())
  const achados = await existem((await Promise.all((await existem(l)).map(f => nativo(f, plat, arq, !!wsl)))).filter(Boolean))
  return wsl ? achados.sort((a, b) => /\.exe$/i.test(a) - /\.exe$/i.test(b)) : achados
}
const acha = lembra(lugares)

function ultimo(pasta, fundo = 0) {
  const l = ler(pasta).sort(), n = fundo < 3 && l.filter(x => /^\d+$/.test(x)).pop()
  if (n) return ultimo(path.join(pasta, n), fundo + 1)
  return Math.max(0, ...[pasta, ...l.slice(-1).map(x => path.join(pasta, x))].map(f => { try { return Math.round(fs.statSync(f).mtimeMs) } catch { return 0 } }))
}
const RASTRO = 'shell_snapshots'
function mexeu(win, env = process.env) {
  const dono = (/^(.*[\\/]Users[\\/][^\\/]+)[\\/](AppData|\.[\w-]+)[\\/]/.exec(win || '') || [])[1]
  return Math.max(...[env.CODEX_HOME || path.join(os.homedir(), '.codex'), dono && path.join(dono, '.codex')].filter(Boolean).map(lar => Math.max(ultimo(path.join(lar, 'sessions')), ultimo(path.join(lar, RASTRO), 3))))
}

function conversa(exe, args, cwd, prazo = PRAZO) {
  return new Promise((ok, mal) => {
    const p = cp.spawn(exe, args, { cwd, windowsHide: true })
    const veio = {}
    let resto = '', erro = '', feito = false
    const fim = (e, v) => {
      if (feito) return
      feito = true
      clearTimeout(relogio)
      p.stdin.end()
      const mata = setTimeout(() => p.kill('SIGKILL'), e ? 0 : 2000)
      p.on('close', () => clearTimeout(mata))
      e ? mal(e) : ok(v)
    }
    const relogio = setTimeout(() => fim(Object.assign(new Error('codex app-server: no answer in time'), { killed: true })), prazo)
    const manda = m => p.stdin.write(JSON.stringify(m) + '\n')
    p.on('error', fim)
    p.on('close', cod => fim(new Error(erro.trim() || `codex app-server ended (${cod})`)))
    p.stdin.on('error', () => {})
    p.stderr.setEncoding('utf8').on('data', t => (erro = (erro + t).slice(-500)))
    p.stdout.setEncoding('utf8').on('data', t => {
      const linhas = (resto + t).split('\n')
      resto = linhas.pop()
      for (const l of linhas) {
        let m
        try { m = JSON.parse(l) } catch { continue }
        if (!m || m.method) continue
        if (m.id === 0) {
          if (m.error) return fim(new Error(m.error.message))
          manda({ method: 'initialized' })
          manda({ id: 1, method: 'account/rateLimits/read' })
          manda({ id: 2, method: 'account/read', params: { refreshToken: false } })
        } else if (m.id === 1 || m.id === 2) veio[m.id] = m
        if (veio[1] && veio[2]) fim(null, [veio[1], veio[2]])
      }
    })
    manda({ id: 0, method: 'initialize', params: { clientInfo: { name: 'craude', title: 'CRAUDE', version: require('../package.json').version } } })
  })
}
const roda1 = (exe, args, cwd) => (args[0] === '--version' ? executa(exe, args, cwd, PRAZO) : conversa(exe, args, cwd))

function colhe(r) {
  const s = (r.rateLimitsByLimitId && r.rateLimitsByLimitId.codex) || r.rateLimits || {}
  const l = [s.primary, s.secondary].filter(w => w && typeof w.usedPercent === 'number')
  const curta = l.find(w => w.windowDurationMins === 300)
  const longa = l.filter(w => w !== curta).sort((a, b) => (b.windowDurationMins === 10080) - (a.windowDurationMins === 10080) || b.windowDurationMins - a.windowDurationMins)[0]
  const de = w => ({ pct: Math.round(10 * w.usedPercent) / 10, zera: w.resetsAt || null })
  const w = longa || curta
  return w ? { ...de(w), mins: w.windowDurationMins, ...(longa && curta ? { cinco: de(curta) } : {}) } : { sem: true }
}

const noPath = plat => doPath(process.env).some(p => (plat === 'win32' ? ['codex.exe', 'codex.cmd'] : ['codex']).some(n => fs.existsSync(path.join(p, n))))
let dito = {}
const nome = (exe, plat, PATH = process.env.PATH) => (dito.exe === exe && dito.plat === plat && dito.PATH === PATH ? dito : (dito = { exe, plat, PATH, cmd: noPath(plat) ? 'codex' : comando(exe, plat) })).cmd

function olha(dir, { exe = acha(false, () => lendo.cru(dir).exe), roda = roda1, agora = Date.now() / 1000, m, plat = process.platform } = {}) {
  const lista = [].concat(exe || [])
  if (!lista.length) return
  const virou = d => (d.zera && agora > d.zera) || (d.cinco && agora > d.cinco.zera)
  const de_novo = d => d.velha || !(d.pct >= 0 || d.sem) || !lista.includes(d.exe) || virou(d) || (m ?? mexeu(d.win)) !== d.m
  const d = lendo.ve(dir, agora, de_novo, (d, grava) => le(d, grava, { dir, lista, roda, agora, plat, m }))
  if (d.velha) return { velha: true, ...(d.porque ? { porque: d.porque } : {}) }
  if (!(d.pct >= 0)) return
  const passou = d.zera && agora > d.zera
  return { pct: passou ? 0 : d.pct, zera: passou ? null : d.zera, mins: d.mins, cinco: d.cinco && agora < d.cinco.zera ? d.cinco : undefined, plano: d.plano, lido: d.lido, cmd: nome(d.exe, plat), win: !!d.win }
}
const desconhece = r => r.error && (r.error.code === -32601 || /unknown (variant|method)|method not found/i.test(r.error.message))
async function le(d, grava, { dir, lista, roda, agora, plat, m }) {
  const usado = win => m ?? mexeu(win)
  grava({ ...d, t: agora, m: usado(d.win) })
  let exe, versao, lento
  for (const f of lista) {
    let v
    try {
      v = (/\d+\.\d+\.\d+/.exec(await roda(f, ['--version'], dir)) || [])[0]
    } catch (e) {
      lento = lento || e.killed
      continue
    }
    const serve = v && num(v) >= num(MINIMA)
    if (v && (!exe || serve)) (exe = f), (versao = v)
    if (serve) break
  }
  if (!exe && lento) return
  const win = porTras(exe || lista[0], plat, 'codex')
  const fim = o => grava({ ...o, exe: exe || lista[0], win, t: agora, m: usado(win) })
  if (!exe) return fim({ velha: true, porque: 'quebrado' })
  if (num(versao) < num(MINIMA)) return fim({ velha: true })
  try {
    const [r, c] = await roda(exe, ['app-server'], dir)
    if (desconhece(r) || desconhece(c)) return fim({ velha: true })
    if (c.error) throw new Error(c.error.message)
    const { account: a, requiresOpenaiAuth } = c.result
    if (!a && requiresOpenaiAuth !== false) return fim({ velha: true, porque: 'fora' })
    if (!a || a.type !== 'chatgpt') return fim({ sem: true })
    if (r.error) throw new Error(r.error.message)
    const q = colhe(r.result)
    fim(q.sem ? q : { ...q, plano: (r.result.rateLimits || {}).planType || a.planType, lido: agora })
  } catch (e) {
    console.error('craude', String(e.message).split('\n')[0])
    fim(d.velha ? {} : d)
  }
}

module.exports = { MINIMA, acabou: lendo.acabou, cru: lendo.cru, esquece: lendo.esquece, acha, lugares, mexeu, conversa, colhe, olha }
