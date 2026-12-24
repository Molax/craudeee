const fs = require('fs')
const path = require('path')
const { CASA, contas, limpa } = require('./contas')
const { converte, mesmo, registro, vivosDe } = require('./leitor')
const { nome, onde } = require('./pastas')
const { PASTA } = require('./titulos')
const varias = require('./varias')

const LE = 64 << 10
const FATIA_MS = 8
const DIZ_MS = 150
const AUSENTE = ['ENOENT', 'ENOTDIR']
const listas = new WeakMap()

const naPasta = p => p.replace(/[^a-zA-Z0-9]/g, '-')
const limpo = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const solta = s => Buffer.from(s).toString()

function* linhas(b, marca) {
  for (let i = b.lastIndexOf(marca); i >= 0; i = i ? b.lastIndexOf(marca, i - 1) : -1) {
    const fim = b.indexOf(10, i)
    try {
      yield JSON.parse(b.toString('utf8', i, fim < 0 ? b.length : fim))
    } catch {
      continue
    }
  }
}
function titulo(b) {
  for (const [tipo, campo] of [['custom-title', 'customTitle'], ['ai-title', 'aiTitle'], ['last-prompt', 'lastPrompt']])
    for (const o of linhas(b, `{"type":"${tipo}"`)) if (typeof o[campo] === 'string' && o[campo].trim()) return o[campo]
  return ''
}
function pastaEm(b, dir) {
  for (let i = b.lastIndexOf('"cwd":"'); i >= 0; i = i ? b.lastIndexOf('"cwd":"', i - 1) : -1) {
    const m = /^"cwd":("(?:[^"\\]|\\.)*")/.exec(b.toString('utf8', i, i + 1024))
    const p = m && JSON.parse(m[1])
    if (p && naPasta(p) === dir) return p
  }
  return ''
}
function pedido(b) {
  for (const l of b.toString('utf8').split('\n')) {
    if (!/"type":"user"/.test(l)) continue
    try {
      const v = converte(JSON.parse(l)).find(i => i.k === 'voce' && i.txt.trim())
      if (v) return v.txt
    } catch {
      continue
    }
  }
  return ''
}
function robo(b) {
  const i = b.indexOf('"entrypoint":"')
  return i >= 0 && b.toString('latin1', i + 14, i + 17) === 'sdk'
}

const mem = Buffer.allocUnsafe(LE)
function le(x) {
  const fd = fs.openSync(x.arq, 'r')
  try {
    const parte = de => mem.subarray(0, fs.readSync(fd, mem, 0, LE, de))
    let b = parte(Math.max(0, x.tam - LE))
    let txt = titulo(b)
    let cwd = pastaEm(b, x.dir)
    if (!txt || !cwd || robo(b)) {
      if (x.tam > LE) b = parte(0)
      if (robo(b)) return undefined
      txt = txt || pedido(b)
      cwd = cwd || pastaEm(b, x.dir)
    }
    return txt.trim() ? { nome: solta(txt.replace(/\s+/g, ' ').trim().slice(0, 120)), cwd: solta(cwd) } : undefined
  } finally {
    fs.closeSync(fd)
  }
}

const respira = () => new Promise(r => setImmediate(r))
async function comeca(c, vscode) {
  const opcao = k => vscode.workspace.getConfiguration('craude').get(k)
  const { mapa, por } = contas([c.cfg, ...(opcao('configDirs') || [])])
  try {
    varias.cores(limpa(opcao('dataDir') || path.join(CASA, '.cache', 'craude')), { contas: por, mapa }, opcao('accountColors') || {})
  } catch (e) {
    console.error('craude', e)
  }
  const s = { todas: [], linhas: [], ruins: 0, falhou: new Set(), abertas: new Set(), pastas: new Map() }
  const vistas = new Set()
  let ate = Date.now() + FATIA_MS
  for (const [cfg, id] of Object.entries(mapa)) {
    const conta = por[id]
    const tenta = f => {
      try {
        return f()
      } catch (e) {
        if (!AUSENTE.includes(e.code)) s.falhou.add(conta.nome)
        return undefined
      }
    }
    for (const pid of vivosDe(cfg)) {
      const r = registro(cfg, pid)
      if (r && mesmo({ ...r, pid })) s.abertas.add(r.sessionId)
    }
    const raiz = path.join(cfg, 'projects')
    const real = tenta(() => fs.realpathSync(raiz))
    if (!real || vistas.has(real)) continue
    vistas.add(real)
    for (const dir of tenta(() => fs.readdirSync(raiz)) || []) {
      if (dir === naPasta(PASTA)) continue
      for (const n of tenta(() => fs.readdirSync(path.join(raiz, dir))) || []) {
        if (!/^[\w-]{36}\.jsonl$/.test(n) || n.slice(0, -6) === c.sid) continue
        const arq = path.join(raiz, dir, n)
        const st = tenta(() => fs.statSync(arq))
        if (st && st.size) s.todas.push({ arq, dir, cfg, conta, sid: n.slice(0, -6), t: st.mtimeMs, tam: st.size })
        if (Date.now() > ate) await respira(), (ate = Date.now() + FATIA_MS)
      }
    }
  }
  s.todas.sort((a, b) => b.t - a.t)
  return s
}

function mais(s, falta) {
  const ate = Date.now() + FATIA_MS
  for (const x of s.todas) {
    if (!falta(x)) continue
    x.lida = true
    try {
      const o = le(x)
      if (o) {
        const l = { sid: x.sid, cfg: x.cfg, dir: x.dir, nome: o.nome, t: x.t, pasta: o.cwd && nome(o.cwd), onde: o.cwd && onde(o.cwd), cwd: o.cwd, aberta: s.abertas.has(x.sid), ...(x.conta.cor && { conta: x.conta.nome, cor: x.conta.cor, letra: x.conta.letra }) }
        s.linhas.push({ ...l, acha: limpo([l.nome, l.pasta, l.conta || ''].join(' ')) })
      }
    } catch (e) {
      if (!AUSENTE.includes(e.code)) s.ruins++
    }
    if (Date.now() > ate) break
  }
  s.linhas.sort((a, b) => b.t - a.t)
}

const existe = (p, sabe = new Map()) => {
  if (!sabe.has(p)) sabe.set(p, p ? fs.promises.stat(p).then(x => x.isDirectory(), () => false) : false)
  return sabe.get(p)
}

async function procura(c, m, vscode) {
  let s = m.novo ? undefined : listas.get(c)
  if (!s) listas.set(c, (s = { pronta: comeca(c, vscode) }))
  s.n = m.n
  const vale = () => !c.fechada && listas.get(c) === s && s.n === m.n
  const d = await s.pronta
  const dir = m.so ? naPasta(c.cwd) : ''
  const falta = x => !x.lida && (!dir || x.dir === dir)
  const quer = limpo(String(m.q || '')).split(/\s+/).filter(Boolean)
  const cabe = x => (!dir || x.dir === dir) && (quer.every(p => x.acha.includes(p)) || x.sid === quer[0])
  let dita = 0
  let quantas = 0
  while (vale()) {
    const { t } = d.todas.find(falta) || { t: 0 }
    const l = d.linhas.filter(x => x.t >= t && cabe(x))
    const fim = !t || l.length > m.ate
    if (fim || (l.length > quantas && Date.now() - dita > DIZ_MS)) {
      dita = Date.now()
      quantas = l.length
      const lista = await Promise.all(l.slice(0, m.ate).map(async ({ acha, dir, cwd, ...x }) => ({ ...x, t: x.t / 1000, dica: cwd, foi: !x.aberta && !(await existe(cwd, d.pastas)) })))
      if (!vale()) return
      c.posta({ t: 'retoma', n: m.n, lista, mais: l.length > m.ate, lendo: !fim, falhou: [...d.falhou], ruins: d.ruins })
    }
    if (fim) return
    mais(d, falta)
    await respira()
  }
}

async function abre(c, m, vscode) {
  const s = listas.get(c)
  const x = s && (await s.pronta).linhas.find(x => x.sid === m.sid && x.cfg === m.cfg)
  listas.delete(c)
  if (!x) return
  if (!x.aberta && !(await existe(x.cwd))) return void c.diz('Não achei mais a pasta desta conversa. Sem ela o Claude não consegue continuar.')
  await vscode.commands.executeCommand('craude.ir', x.sid, x.cfg, true)
}

async function responde(c, m, vscode) {
  if (m.faz === 'fecha') return void listas.delete(c)
  if (m.faz === 'abre') return abre(c, m, vscode)
  try {
    await procura(c, m, vscode)
  } catch (e) {
    console.error('craude', e)
    listas.delete(c)
    c.posta({ t: 'retoma', n: m.n, lista: [], erro: true })
  }
}

module.exports = { responde }
