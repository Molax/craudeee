const SEM_LINHA_MS = 5000
const FOLGA_MS = 1000
const TAG = /<\/?pasted_content[^>]*>\n?/g
const DELE = /^\s*<(\w+-[\w-]+|channel)[\s>]/
const COLADA = /^.*[\\/]craude[\\/]imagens[\\/]\S+$/gm

function barrada(o) {
  const m = o.type === 'system' && o.subtype === 'informational' && String(o.content).match(/^UserPromptSubmit operation blocked by hook:\s*([\s\S]*?)(?:\n\nOriginal prompt: ([\s\S]*))?$/)
  return m ? { porque: m[1].trim(), txt: m[2] || '' } : undefined
}

const comando = t => /^\/[^\s/\\<>]+(\s|$)/.test(t)
const shell = t => /^\s*!/.test(t)
const resume = t => /^\/compact(\s|$)/.test(t)
const PAROU_MS = 2000

function chave(t) {
  if (comando(t)) return t.trim().split(/\s/)[0].normalize()
  return t.replace(TAG, '').replace(/\[Image #\d+\]/g, '').replace(/^.*[\\/].*\.(png|jpe?g|gif|webp)$/gim, '').replace(/\S+\.(png|jpe?g|gif|webp)\b/gi, '').replace(/^\s*!/, '').replace(/[\s\x00-\x1f\x7f-\x9f]+/g, '')
}

class Espera {
  constructor() {
    Object.assign(this, { fila: [], saiu: [], voltou: new Set(), chegou: [], barradas: [], anota: false })
  }

  ouve(o, itens) {
    const t = Date.parse(o.timestamp) || 0
    if (o.type === 'queue-operation') {
      this.anota = true
      const txt = String(o.content || '')
      if (o.operation === 'enqueue') {
        let id = o.timestamp
        while (this.fila.some(e => e.id === id)) id += '+'
        return void this.fila.push({ id, t, txt, uuid: o.commandUuid })
      }
      const n = o.operation === 'dequeue' ? 0 : [e => e.uuid && e.uuid === o.commandUuid, e => e.txt === txt, e => !e.txt].map(f => this.fila.findIndex(f)).find(n => n >= 0) ?? -1
      const [e] = n < 0 ? [] : this.fila.splice(n, 1)
      if (e && o.operation === 'popAll') this.voltou.add(e.id)
      else if (e && o.operation === 'dequeue') this.saiu.push(e.txt)
      return
    }
    for (const i of itens) if (i.k === 'voce' || i.k === 'casca') this.entra(i.txt, t, i)
    const cru = o.type === 'user' && o.message ? o.message.content : o.subtype === 'local_command' ? o.content : ''
    const c = String(cru).match(/^\s*<command-[\s\S]*?<command-name>([^<]*)<|^\s*<command-name>([^<]*)</)
    const b = barrada(o)
    if (b) this.barradas.push({ txt: b.txt, t })
    if (c) this.comando = { txt: (c[1] || c[2]).trim(), t }, this.entra(this.comando.txt, t)
    else if (o.type === 'system' && /^Unknown command: /.test(o.content)) this.entra(o.content.slice(17).split(/\s/)[0].replace(/\.$/, ''), t)
  }

  entra(txt, t, item) {
    const tira = (l, f) => { const n = l.findIndex(f); return n >= 0 && l.splice(n, 1) }
    if (!(item && item.meio) && !tira(this.saiu, x => chave(x) === chave(txt))) tira(this.fila, e => chave(e.txt) === chave(txt))
    this.chegou.push({ txt, t, item })
  }
}

class Fila {
  constructor() {
    this.minhas = []
    this.resumo = 0
    this.semResumo = false
  }

  poe(txt, id) {
    const m = { id, txt, t: 0, em: Date.now() }
    this.minhas.push(m)
    return m
  }

  tira(m) {
    this.minhas = this.minhas.filter(x => x !== m)
  }

  noAr(m) {
    return !!m.t && !m.cli && !(m.viu && !m.ocupado)
  }

  mudo(m) {
    return this.minhas.includes(m) && this.noAr(m) && !(comando(m.txt) && (m.calada ?? m.ocupado))
  }

  segura() {
    return this.minhas.some(m => m.segura && !m.t)
  }

  confere(e, status, agora = Date.now()) {
    const antes = (m, x) => (m.t || m.desde) && x.t >= (m.t || m.desde) - FOLGA_MS
    const parece = x => !comando(x.txt) && !DELE.test(x.txt.replace(TAG, '')) && this.minhas.find(m => m.t && x.t >= m.t && !m.cli && !comando(m.txt) && !shell(m.txt))
    const vindos = e.chegou.splice(0).map(c => {
      if (resume(c.txt) && c.t >= this.resumo - SEM_LINHA_MS) this.resumo = 0
      const m = this.minhas.find(m => antes(m, c) && chave(m.txt) === chave(c.txt))
      if (m) this.tira(m)
      return [c, m]
    })
    for (const [c, igual] of vindos) {
      const m = igual || (c.item && c.item.k === 'voce' && parece(c))
      if (!m) continue
      this.tira(m)
      if (c.item) for (const p of m.txt.match(COLADA) || []) if (!c.item.txt.includes(p)) c.item.txt += '\n' + p
    }
    for (const b of e.barradas.splice(0)) {
      const m = this.minhas.find(m => antes(m, b) && chave(m.txt) === chave(b.txt))
      if (m) Object.assign(m, { cli: undefined, t: 0, viu: false, volta: false, fora: 'barrada' })
    }
    for (const x of e.fila) {
      const m = !this.minhas.some(m => m.cli === x.id) && this.minhas.find(m => antes(m, x) && !m.cli && chave(m.txt) === chave(x.txt))
      if (m) m.cli = x.id
    }
    for (const x of e.fila) {
      const m = !this.minhas.some(m => m.cli === x.id) && parece(x)
      if (m) m.cli = x.id
    }
    if (status === 'busy') for (const m of this.minhas) if (m.t) m.viu = true
    if (!['idle', 'shell'].includes(status)) this.parou = 0
    else this.parou = this.parou || agora
    if (this.resumo && !['busy', 'waiting', 'fora'].includes(status) && !(this.parou && agora - this.parou < PAROU_MS)) this.resumo = 0, this.semResumo = !!this.parou
    this.minhas = this.minhas.filter(m => {
      if (m.cli) {
        if (e.fila.some(x => x.id === m.cli)) return true
        const volta = m.volta && e.voltou.has(m.cli)
        if (volta) Object.assign(m, { cli: undefined, t: 0, viu: false, volta: false, fora: true })
        else if (resume(m.txt)) this.resumo = agora
        return volta
      }
      if (!m.t) return true
      if (resume(m.txt) && status === 'busy' && (!m.ocupado || agora - m.t >= SEM_LINHA_MS)) return (this.resumo = m.t), false
      const acabou = m.viu && this.parou && agora - this.parou >= SEM_LINHA_MS
      if (acabou && m.ocupado && !e.anota && this.mudo(m)) return Object.assign(m, { t: 0, viu: false, fora: 'mudo' }), true
      if (m.olha && status !== 'waiting' && comando(m.txt) && this.mudo(m)) return true
      if (comando(m.txt)) return status !== 'waiting' && agora - m.t < SEM_LINHA_MS
      if (m.ocupado && e.anota && this.mudo(m)) return true
      return !acabou
    })
  }

  esperando(e, desde) {
    return e.fila.filter(x => x.t >= desde).map(x => ({ x, m: this.minhas.find(m => m.cli === x.id) })).filter(({ x, m }) => m || !DELE.test(x.txt.replace(TAG, '')))
  }

  sai(m, e, desde) {
    const l = this.esperando(e, desde)
    if (!m.cli || !l.every(x => x.m) || (shell(m.txt) && l.length > 1)) return []
    return shell(m.txt) ? [m] : l.map(x => x.m).filter(x => !shell(x.txt))
  }

  lista(e, { desde, status, pode, solta }) {
    const soltas = this.minhas.filter(m => !m.cli)
    const segura = this.segura()
    return [
      ...this.esperando(e, desde).map(({ x, m }) => (m ? { id: m.id, txt: m.txt, na: 'fila', cancela: pode && this.sai(m, e, desde).length > 0 } : { id: x.id, txt: x.txt.replace(TAG, ''), na: 'fila', cancela: false })),
      ...soltas.map(m => ({ id: m.id, txt: m.txt, na: m.ocupado || (!m.t && (solta || segura || status === 'busy')) ? 'fila' : m.t && shell(m.txt) && status === 'busy' ? 'roda' : !m.t && ['abrindo', 'parada'].includes(status) ? 'abre' : 'vai', cancela: !m.t && !!(solta || segura), ...(!m.t && segura && { depois: true }) })),
    ]
  }
}

module.exports = { Espera, Fila, TAG, barrada, comando, shell }
