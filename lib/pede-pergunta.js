const crypto = require('crypto')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const WIN = process.platform === 'win32'
const DIA_S = 86400
const TARDA_MS = 3000
const CHEGA_MS = 700
let abertas = []
let chave = '/' + crypto.randomBytes(8).toString('hex')
let ligando
let servidor
let nosso

const escuta = antes => (ligando = ligando || new Promise(ok => {
  if (antes) chave = antes.chave
  const s = http.createServer(chegou)
  const arq = path.join(os.tmpdir(), `craude-${chave.slice(1)}.sock`)
  s.on('error', () => (antes && WIN ? s.listen((antes = 0), '127.0.0.1') : ok()))
  if (antes && !WIN) fs.rmSync(arq, { force: true })
  s.listen(...(WIN ? [(antes || {}).porta || 0, '127.0.0.1'] : [arq]), () => {
    nosso = WIN ? { type: 'http', url: `http://127.0.0.1:${s.address().port}${chave}` } : { type: 'command', command: `curl -qs --noproxy '*' --unix-socket '${arq}' --data-binary @- http://craude${chave} 2>/dev/null || :` }
    servidor = s
    ok({ chave, porta: WIN ? s.address().port : 0 })
  })
  s.unref()
  if (!WIN) process.once('exit', () => fs.rmSync(arq, { force: true }))
}))

const junta = () => servidor && { servidor, nosso, chave, abertas }
function herda(h) {
  if (!h) return
  ;({ servidor, nosso, chave, abertas } = h)
  ligando = Promise.resolve({ chave, porta: WIN ? servidor.address().port : 0 })
  servidor.removeAllListeners('request').on('request', chegou)
}

const boas = l => Array.isArray(l) && l.length > 0 && l.every(q => q && typeof q.question === 'string')

function chegou(q, r) {
  let txt = ''
  q.setEncoding('utf8')
  q.on('data', d => (txt += d).length > 5e6 && q.destroy())
  q.on('end', () => {
    let o
    try {
      o = JSON.parse(txt)
    } catch {}
    if (q.url !== chave || !o || !o.session_id || !boas((o.tool_input || {}).questions)) return r.end()
    const p = { id: 'pergunta-' + crypto.randomUUID(), o, r, t: Date.now(), uso: '' }
    abertas.push(p)
    r.on('close', () => tira(p))
  })
}

const tira = p => abertas.includes(p) && abertas.splice(abertas.indexOf(p), 1)
const solta = c => abertas.filter(p => p.o.session_id === c.sid).forEach(larga)
const larga = p => (tira(p), p.r.end())

const ganchos = g => (nosso ? { hooks: { ...g.hooks, PermissionRequest: [...((g.hooks || {}).PermissionRequest || []), { matcher: 'AskUserQuestion', hooks: [{ ...nosso, timeout: DIA_S }] }] } } : g)

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const limpa = l => l.map(q => ({ txt: q.question, varias: !!q.multiSelect, ops: (Array.isArray(q.options) ? q.options : []).filter(Boolean).map(o => ({ nome: String(o.label || ''), sobre: String(o.description || ''), previa: String(o.preview || '') })) }))
const feita = (id, l, livre) => ({ tipo: 'pergunta', id, txt: l[0].question, qs: limpa(l), livre })

function doArquivo(c) {
  try {
    if (!c.arqPerg || fs.statSync(c.arqPerg).mtimeMs < c.esperaDesde - 5000) return undefined
    const o = JSON.parse(fs.readFileSync(c.arqPerg, 'utf8'))
    return o.session_id === c.sid ? { id: o.tool_use_id || 'gancho', l: o.tool_input.questions } : undefined
  } catch {
    return undefined
  }
}

function daVez(c, pend) {
  const minhas = abertas.filter(p => p.o.session_id === c.sid)
  if (!minhas.length) return undefined
  const f = doArquivo(c)
  const usos = [...pend.filter(v => v.perg).map(v => ({ id: v.id, l: v.perg })), ...(f ? [f] : [])]
  for (const p of [...minhas].reverse()) {
    p.uso = p.uso || (usos.find(u => igual(u.l, p.o.tool_input.questions) && !minhas.some(x => x.uso === u.id)) || {}).id || ''
    if (p.uso ? c.leitor.itens.some(i => i.k === 'res' && i.id === p.uso) : p.t < c.esperaDesde - 5000) larga(p)
  }
  const l = minhas.filter(p => abertas.includes(p))
  return l.find(p => p.uso) || l.at(-1)
}

function le(c, pend) {
  if (['permission prompt', 'dialog open'].includes(c.reg.waitingFor)) return undefined
  const p = daVez(c, pend)
  if (p) return feita(p.id, p.o.tool_input.questions, true)
  if (c.respostaEm >= c.esperaDesde) return Date.now() - c.respostaEm > TARDA_MS ? { tipo: 'terminal' } : null
  const v = pend[0]
  const f = pend.length > 1 ? undefined : v && v.perg ? { id: v.id, l: v.perg } : doArquivo(c)
  if (!f || !boas(f.l)) return undefined
  if (nosso && Date.now() - c.esperaDesde < CHEGA_MS) return null
  if (f.l.length === 1 && !f.l[0].multiSelect) return feita(f.id, f.l, false)
  return Date.now() - c.esperaDesde > 2000 ? { ...feita(f.id, f.l, false), so: true } : null
}

const semTecla = t => t.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '').trim()

function responde(c, p, m) {
  const g = abertas.find(x => x.id === p.id)
  const o = p.qs[0].ops[m.op]
  if (!g && (!o || p.so)) return
  if (g) {
    const r = m.respostas || [o && o.nome]
    const bom = x => (Array.isArray(x) ? x.map(semTecla).filter(Boolean) : semTecla(String(x || '')))
    const answers = Object.fromEntries(p.qs.map((q, n) => [q.txt, bom(r[n])]))
    if (Object.values(answers).some(x => !x.length)) return
    tira(g)
    g.r.setHeader('content-type', 'application/json')
    g.r.end(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow', updatedInput: { ...g.o.tool_input, answers } } } }))
  } else c.term.sendText(String(Number(m.op) + 1), false)
  c.respostaEm = Date.now()
}

module.exports = { escuta, ganchos, herda, junta, le, responde, solta }
