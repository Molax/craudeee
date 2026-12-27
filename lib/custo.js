const fs = require('fs')
const path = require('path')
const { json } = require('./contas')
const { REF, peso } = require('./medidor')
const { largada } = require('./largada')
const { cotacao, dinheiro } = require('./saldo')

const PEDACO = 1 << 20
const DESCANSA = 8 << 20
const MUITO = 32 << 20
const GUARDA_MS = 30 * 86400000
const USO = Buffer.from('"usage":{')
const respira = () => new Promise(r => setImmediate(r))

class Custo {
  constructor(arq, pasta) {
    Object.assign(this, { arq, pos: new Map(), meus: new Map(), ult: new Map(), eu: 0, ajudantes: 0, leu: 0, novo: 0, nota: pasta && path.join(pasta, path.basename(arq, '.jsonl') + '.json') })
    const x = this.nota && json(this.nota)
    if (x && x.v === 1) Object.assign(this, { pos: new Map(x.pos), meus: new Map(x.meus), ult: new Map(x.ult), eu: x.eu, ajudantes: x.ajudantes })
  }

  guarda() {
    if (!this.nota || this.novo < MUITO) return
    this.novo = 0
    const d = path.dirname(this.nota), { eu, ajudantes } = this
    fs.mkdirSync(d, { recursive: true })
    for (const n of fs.readdirSync(d)) if (fs.statSync(path.join(d, n)).mtimeMs < Date.now() - GUARDA_MS) fs.rmSync(path.join(d, n), { force: true })
    fs.writeFileSync(`${this.nota}.${process.pid}`, JSON.stringify({ v: 1, eu, ajudantes, pos: [...this.pos], meus: [...this.meus], ult: [...this.ult] }))
    fs.renameSync(`${this.nota}.${process.pid}`, this.nota)
  }

  linha(l, k) {
    if (!l.includes('"usage"') || !l.includes('"type":"assistant"')) return
    let o
    try {
      o = JSON.parse(l)
    } catch {
      return
    }
    const m = o.message
    if (o.type !== 'assistant' || !m || !m.usage || m.model === '<synthetic>') return
    const id = m.id || o.uuid, seu = k === 'eu'
    if (!seu && this.meus.has(id)) return
    const u = this.ult.get(this.lendo), era = seu ? this.meus.get(id) || 0 : u && u[0] === id ? u[1] : 0
    const v = (peso(m.model || '', m.usage) * REF) / 1e6
    this[k] += v - era
    if (seu) this.meus.set(id, v)
    else this.ult.set(this.lendo, [id, v])
  }

  async le(arq, k) {
    const f = await fs.promises.open(arq, 'r').catch(() => undefined)
    if (!f) return
    try {
      const { size } = await f.stat()
      let pos = this.pos.get(arq) || 0
      if (size < pos) pos = 0
      let cabe = PEDACO
      while (pos < size) {
        const buf = cabe === PEDACO ? (this.buf = this.buf || Buffer.allocUnsafe(PEDACO)) : Buffer.allocUnsafe(cabe)
        const { bytesRead } = await f.read(buf, 0, cabe, pos)
        const b = buf.subarray(0, bytesRead), fim = b.lastIndexOf(10)
        this.leu += bytesRead
        this.novo += bytesRead
        if (fim < 0) {
          if (pos + bytesRead >= size) break
          cabe *= 2
          continue
        }
        this.lendo = arq
        for (let i = b.indexOf(USO); i >= 0 && i < fim;) {
          const de = b.lastIndexOf(10, i) + 1, ate = b.indexOf(10, i)
          this.linha(b.toString('utf8', de, ate), k)
          i = b.indexOf(USO, ate)
        }
        this.pos.set(arq, (pos += fim + 1))
        cabe = PEDACO
        await (this.leu > DESCANSA ? ((this.leu = 0), new Promise(r => setTimeout(r, 250))) : respira())
      }
    } finally {
      await f.close()
    }
  }

  async soma() {
    await this.le(this.arq, 'eu')
    const d = path.join(this.arq.slice(0, -6), 'subagents')
    for (const n of await fs.promises.readdir(d, { recursive: true }).catch(() => [])) if (n.endsWith('.jsonl')) await this.le(path.join(d, n), 'ajudantes')
    this.guarda()
    return { eu: this.eu, ajudantes: this.ajudantes }
  }
}

const contas = new WeakMap()
const CADA_MS = 20000
let vez = false

async function passo(c, arq, dir, diz) {
  let x = contas.get(c)
  if (!x || x.soma.arq !== arq) contas.set(c, (x = { soma: new Custo(arq, path.join(dir, 'custo')), t: 0 }))
  if (vez || Date.now() - x.t < CADA_MS) return
  vez = true
  try {
    const { eu, ajudantes } = await x.soma.soma()
    if (eu + ajudantes < 0.01) return
    x.inicio = x.inicio || await largada(arq)
    const d = await cotacao(dir)
    const v = n => dinheiro(d.vale ? 'R$' : 'US$', n * (d.vale || 1)).replace(/(\d{2,}),\d\d$/, '$1')
    const r = { total: v(eu + ajudantes), eu: v(eu), ajudantes: ajudantes >= 0.005 ? v(ajudantes) : '', dolar: d.vale ? `Dólar a ${dinheiro('R$', d.vale)}, do Banco Central em ${d.de}.` : '' }
    if (x.inicio) r.inicio = { ...x.inicio, arquivo: undefined }
    if (contas.get(c) === x && JSON.stringify(r) !== x.dito) (x.dito = JSON.stringify(r)), diz(r)
  } finally {
    vez = false
    x.t = Date.now()
  }
}

module.exports = { Custo, passo }
