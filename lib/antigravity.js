const fs = require('fs')
const os = require('os')
const path = require('path')
const { num, doWsl, doPath, donos, existem, lembra, porTras, roda, guarda } = require('./vizinho')

const MINIMA = '1.5.22'
const CHEIO = 90
const MODELO = 'gemini-helium-low'

const lendo = guarda('antigravity.json')
const mexeu = win => Math.max(0, ...[os.homedir(), (/^(.*[\\/]Users[\\/][^\\/]+)[\\/]AppData[\\/]/.exec(win || '') || [])[1]].filter(Boolean).map(c => {
  try { return Math.round(fs.statSync(path.join(c, '.gemini', 'antigravity-cli', 'conversations')).mtimeMs) } catch { return 0 }
}))

async function lugares({ plat = process.platform, env = process.env, casa = os.homedir(), wsl = doWsl(plat) } = {}) {
  const win = plat === 'win32', noPath = doPath(env)
  const pastas = [...noPath, win ? path.join(env.LOCALAPPDATA || path.join(casa, 'AppData', 'Local'), 'agy', 'bin') : path.join(casa, '.local', 'bin')]
  const l = pastas.flatMap(p => (win ? ['agy.exe', 'agy.cmd'] : ['agy']).map(n => path.join(p, n)))
  if (wsl) l.push(...noPath.map(p => path.join(p, 'agy.exe')), ...(await donos(noPath, wsl)).map(u => path.join(u, 'AppData', 'Local', 'agy', 'bin', 'agy.exe')))
  return existem(l)
}
const acha = lembra(lugares)

function comando(exe, plat = process.platform, env = process.env) {
  const nome = path.basename(exe)
  if ((env.PATH || '').split(path.delimiter).filter(Boolean).map(p => path.join(p, nome)).find(f => fs.existsSync(f)) === exe) return plat === 'win32' ? nome.replace(/\.exe$/i, '') : nome
  const p = plat === 'win32' ? exe.replace(/\\/g, '/') : exe
  return /^[\w./:-]+$/.test(p) ? p : `'${p.replace(/'/g, "'\\''")}'`
}

const roda1 = (exe, args, cwd) => roda(exe, args, cwd, 40000)

function colhe(txt) {
  const l = JSON.parse(txt.slice(txt.indexOf('{'))).command.data.groups.flatMap(g => g.buckets || []).filter(b => !b.disabled && typeof b.remaining_fraction === 'number')
    .map(b => ({ semana: /week/i.test(b.window + b.id), pct: Math.round(1000 * (1 - b.remaining_fraction)) / 10, zera: Date.parse(b.reset_time) / 1000 || null })).sort((a, b) => b.pct - a.pct)
  const semana = l.find(b => b.semana) || l[0], cinco = l.find(b => !b.semana && b !== semana)
  return { pct: semana.pct, zera: semana.zera, ...(cinco ? { cinco: { pct: cinco.pct, zera: cinco.zera } } : {}) }
}

function olha(dir, { exe = acha(false, () => lendo.cru(dir).exe), roda = roda1, agora = Date.now() / 1000, m, plat = process.platform } = {}) {
  const lista = [].concat(exe || [])
  if (!lista.length) return
  const de_novo = d => d.velha || !(d.pct >= 0) || !lista.includes(d.exe) || (m ?? mexeu(d.win)) !== d.m || (d.zera && agora > d.zera)
  const d = lendo.ve(dir, agora, de_novo, (d, grava) => le(dir, d, grava, lista, roda, agora, plat))
  if (d.velha) return { velha: true, ...(d.porque ? { porque: d.porque } : {}), terminal: d.terminal || 'agy' }
  return d.pct >= 0 ? { pct: d.zera && agora > d.zera ? 0 : d.pct, zera: agora > d.zera ? null : d.zera, cinco: d.cinco && agora < d.cinco.zera ? d.cinco : undefined, cmd: d.cmd, win: !!d.win } : undefined
}
async function le(dir, d, grava, lista, roda, agora, plat) {
  grava({ ...d, t: agora, m: mexeu(d.win) })
  let exe, v, lento
  for (const f of lista) {
    let x
    try {
      x = (/\d+\.\d+\.\d+/.exec(await roda(f, ['--version'], dir)) || [])[0]
    } catch (e) {
      lento = lento || e.killed
      continue
    }
    const serve = x && num(x) >= num(MINIMA)
    if (x && (!exe || serve)) (exe = f), (v = x)
    if (serve) break
  }
  if (!exe && lento) return
  const win = porTras(exe || lista[0], plat, 'agy'), cmd = comando(exe || lista[0], plat)
  const fim = o => grava({ ...o, exe: exe || lista[0], cmd, terminal: plat === 'win32' ? 'agy' : cmd, win, t: agora, m: mexeu(win) })
  if (!exe) return fim({ velha: true, porque: 'quebrado' })
  if (num(v) < num(MINIMA)) return fim({ velha: true })
  try {
    fim(colhe(await roda(exe, ['usage', '--json'], dir)))
  } catch (e) {
    if (/please sign in/i.test(e.message)) return fim({ velha: true, porque: 'fora' })
    console.error('craude', String(e.message).split('\n')[0])
    fim(d.velha ? {} : d)
  }
}

const texto = d => (d && !d.velha && d.pct < CHEIO && !(d.cinco && d.cinco.pct >= CHEIO) ? `# Ears, eyes and brush: Antigravity (Google, the person's own account)
For what you cannot do yourself, and only that: hear an audio, watch a video saved here, make or change a picture. From the folder of the file; the answer is in \`response\`:
\`${d.cmd || 'agy'} -p "<task>" --output-format json --model ${MODELO} < /dev/null\`
${d.win ? '- It is the Windows program: name every file it reads or writes by its full Windows path (`wslpath -w "$PWD"`, then \\ and the name).\n' : ''}- Audio (voice message, meeting), about 10 s: "Listen to X. Write everything that is said to X.txt in this folder. Reply with a summary of 3 lines." Video the same: "Watch X: ...". Then read only what you need of the .txt.
- Picture (post, cover, photo to fix), about 30 s: "Create an image: <what, shape, the exact words on it>. Save it as X.png in this folder. Reply only with the file name." Look at it once, small.
- One request = one call, each uses 1 to 3% of a small weekly quota. Never for code, texts, translations, searches, web pages, photos to read or PDFs: you do those as fast. No link of YouTube, nothing with passwords or documents of the person unless they asked for that file.
- Error, empty or no quota: say it in one sentence, do not try again.
` : '')

module.exports = { CHEIO, MINIMA, acabou: lendo.acabou, cru: lendo.cru, esquece: lendo.esquece, acha, lugares, comando, colhe, olha, texto }
