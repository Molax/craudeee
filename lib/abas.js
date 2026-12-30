const fs = require('fs')
const path = require('path')
const { vivo, vivoDe } = require('./leitor')

function junta(estado, notas) {
  const tem = new Map(Object.values(estado.contas).flatMap(c => c.agentes.filter(a => a.tipo === 'conversa').map(a => [a.sid, a])))
  for (const n of notas)
    for (const t of n.conversas || []) {
      const c = estado.contas[estado.mapa[t.cfg]]
      const ja = tem.get(t.sid)
      if (ja && t.sinal) ja.sinal = t.sinal
      if (ja && t.acao) ja.acao = t.acao
      if (!c || !t.sid || ja) continue
      const a = { aba: true, tipo: 'conversa', sid: t.sid, nome: t.nome || 'Nova conversa', pasta: path.basename(t.cwd || ''), cwd: t.cwd, ctx: t.ctx || null, teto: t.teto || null, min: 0, vivo: 0, roda: false, espera: false, dono: null, cinzas: 0, pid: null, oficial: t.oficial, sinal: t.sinal }
      tem.set(t.sid, a)
      c.agentes.push(a)
    }
}

const LE = 64 << 10
const lidos = new Map()
function nomes(arq) {
  const { mtimeMs: m, size } = fs.statSync(arq)
  const c = lidos.get(arq)
  if (c && c.m === m) return c.l
  const fd = fs.openSync(arq, 'r')
  const le = de => { const b = Buffer.alloc(Math.min(LE, size - de)); return b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, de)) }
  let linhas
  try {
    linhas = [...le(0).split('\n'), ...(size > LE ? le(Math.max(LE, size - LE)).split('\n') : [])]
  } finally {
    fs.closeSync(fd)
  }
  const l = new Set()
  let pedido = ''
  for (const t of linhas) {
    const titulo = /^\{"type":"(ai|custom)-title"/.test(t)
    if (!titulo && (pedido || !/^\{.{0,400}"type":"user"/.test(t))) continue
    let o
    try { o = JSON.parse(t) } catch { continue }
    if (titulo) l.add(o.customTitle || o.aiTitle)
    else if (!o.isMeta && o.message) {
      const x = o.message.content
      pedido = String(typeof x === 'string' ? x : ((x || []).find(b => b.type === 'text') || {}).text || '').replace(/<(ide_\w+|system-reminder|command-\w+|local-command-\w+)>[\s\S]*?<\/\1>/g, '').replace(/\s+/g, ' ').trim()
    }
  }
  l.delete(undefined)
  const saem = [...l].reverse()
  if (pedido) saem.push(pedido.slice(0, 140))
  lidos.set(arq, { m, l: saem })
  return saem
}

const OLHA = 80
const achados = new Map()
function procura(cfg, cwd, t) {
  const k = cfg + '|' + cwd + '|' + t
  const c = achados.get(k)
  if (c && (c.l.length || Date.now() - c.t < 60000)) return c.l
  const d = path.join(cfg, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'))
  const l = []
  if (fs.existsSync(d)) {
    const arqs = fs.readdirSync(d).filter(n => n.endsWith('.jsonl')).map(n => { try { return [fs.statSync(path.join(d, n)).mtimeMs, n] } catch { return [0, n] } }).sort((a, b) => b[0] - a[0]).slice(0, OLHA)
    for (const [m, n] of arqs) {
      if (l.length) break
      try {
        const tem = m ? nomes(path.join(d, n)) : []
        if (tem.some(x => x.startsWith(t))) l.push({ sid: n.slice(0, -6), nome: tem[0] })
      } catch (e) {
        if (e.code !== 'ENOENT') throw e
      }
    }
  }
  achados.set(k, { t: Date.now(), l })
  return l
}
function oficiais(estado, { cfg, cwd, titulos = [] }, janela) {
  const vivas = new Set(Object.values(estado.contas).flatMap(c => c.agentes.filter(a => a.tipo === 'conversa').map(a => a.sid)))
  const usadas = new Set()
  return titulos.filter(t => t && t !== 'Claude Code').flatMap((t, n) => {
    const l = procura(cfg, cwd, t.replace(/…$/, '')).filter(x => !usadas.has(x.sid))
    const x = l.find(y => vivas.has(y.sid)) || l[0]
    if (x) usadas.add(x.sid)
    return [{ sid: x ? x.sid : `aba:${janela}:${n}:${t}`, nome: x ? x.nome : t, cfg, cwd, oficial: { janela, titulo: t, achou: !!x } }]
  })
}

function vigia(dir, minha, mudou) {
  const notas = path.dirname(minha)
  fs.mkdirSync(notas, { recursive: true })
  const foto = () => fs.readdirSync(notas).filter(n => n !== path.basename(minha)).map(n => { try { return n + fs.readFileSync(path.join(notas, n), 'utf8') } catch { return '' } }).join('\n')
  let antes = foto()
  let espera
  const logo = f => (clearTimeout(espera), (espera = setTimeout(f, 80)))
  const olhos = [
    fs.watch(notas, (_, n) => n !== path.basename(minha) && logo(() => { const h = foto(); if (h !== antes) mudou((antes = h)) })),
    fs.watch(dir, (_, n) => /^(estado|quem)\.json$/.test(n) && logo(mudou)),
  ]
  for (const o of olhos) o.on('error', e => (console.error('craude', e), o.close()))
  return () => (clearTimeout(espera), olhos.forEach(o => o.close()))
}

let ultima = ''
function anota(arq, nota) {
  const txt = JSON.stringify(nota)
  if (txt === ultima && fs.existsSync(arq)) return fs.utimesSync(arq, new Date(), new Date())
  fs.mkdirSync(path.dirname(arq), { recursive: true })
  fs.writeFileSync(arq + '.tmp', txt)
  fs.renameSync(arq + '.tmp', arq)
  ultima = txt
}

function emUso(d, minha) {
  let notas = []
  try {
    notas = fs.readdirSync(d).filter(n => /^\d+\.json$/.test(n) && n !== path.basename(minha) && vivo(parseInt(n, 10)))
  } catch {}
  return new Set(notas.flatMap(n => {
    try {
      return JSON.parse(fs.readFileSync(path.join(d, n), 'utf8')).abas || []
    } catch {
      return []
    }
  }))
}

function deixadas(d, cwd, casa) {
  let notas = []
  try {
    notas = fs.readdirSync(d).filter(n => /^\d+\.json$/.test(n) && !vivo(parseInt(n, 10)))
  } catch {}
  return notas.flatMap(n => {
    try {
      const { filhos = [], conversas = [], voltam = [], cwd: dela, casa: deQuem } = JSON.parse(fs.readFileSync(path.join(d, n), 'utf8'))
      if (deQuem !== casa) return []
      if (voltam.length) return voltam.filter(f => (!f.lista || casa || dela === cwd) && (vivoDe(f.cfg, f.sid) || vivo(f.pid)))
      return conversas.map(c => [c, vivoDe(c.cfg, c.sid)]).filter(([, r]) => r && filhos.includes(r.pid)).map(([c, r]) => ({ pid: r.pid, cfg: c.cfg, sid: c.sid }))
    } catch {
      return []
    }
  })
}

module.exports = { junta, oficiais, nomes, vigia, anota, deixadas, emUso }
