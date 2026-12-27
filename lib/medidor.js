const fs = require('fs')
const fsp = fs.promises
const path = require('path')
const { contas, json, jsonFixo, login } = require('./contas')
const { antiga } = require('./versao')
const { campo, mesmo, vivo, vivosDe } = require('./leitor')
const { Limites, pastaLeitura } = require('./limite')
const { nomeia } = require('./obra')

const TICK_MS = 4000
const OCIOSO_S = 40
const LIDER_S = 12
const CAUDA = 2 << 20
const CAUDA_MAX = 64 << 20
const GUARDA_S = 3600
const MEDIA_S = 600
const VIVO_S = 60
const PASSO_S = 5
const BARRAS = 60
const AJUDANTE_S = 600
const RECENTES = 10
const REPETE = 10

const PRECOS = [
  [/fable-5-[2-9]/, 8, 0.2, 40], [/fable/, 10, 0.5, 50],
  [/opus-5-[5-9]/, 4, 0.2, 20], [/opus-(5|4-[5-9])/, 5, 0.5, 25], [/opus/, 15, 1.5, 75],
  [/sonnet-5/, 2, 0.2, 10], [/sonnet/, 3, 0.3, 15], [/haiku-[5-9]/, 0.1, 0.01, 0.5], [/haiku/, 1, 0.1, 5],
]
const REF = 4

function peso(modelo, u) {
  const [, pi, pr, po] = PRECOS.find(p => p[0].test(modelo)) || PRECOS[2]
  const cc = u.cache_creation_input_tokens || 0
  const c5 = (u.cache_creation && u.cache_creation.ephemeral_5m_input_tokens) || 0
  return ((u.input_tokens || 0) * pi + c5 * pi * 1.25 + (cc - c5) * pi * 2 + (u.cache_read_input_tokens || 0) * pr + (u.output_tokens || 0) * po) / REF
}

async function comeco(arq, tam) {
  let ini = Math.max(0, tam - CAUDA)
  if (!ini) return 0
  const desde = Date.now() / 1000 - MEDIA_S - VIVO_S
  const f = await fsp.open(arq, 'r')
  try {
    const buf = Buffer.alloc(CAUDA)
    for (let passo = CAUDA * 2; ini > Math.max(0, tam - CAUDA_MAX); passo *= 2) {
      const { bytesRead } = await f.read(buf, 0, CAUDA, ini)
      const m = buf.toString('latin1', 0, bytesRead).match(/"timestamp":"([^"\\]{19,35})"/)
      if (m && Date.parse(m[1]) / 1000 <= desde) break
      ini = Math.max(0, ini - passo)
    }
  } finally {
    await f.close()
  }
  return ini
}

class Arquivo {
  constructor(arq) {
    Object.assign(this, { arq, pos: undefined, resto: Buffer.alloc(0), msgs: new Map(), usos: [], ctx: null, maior: 0, modelo: '', titulo: '', mtime: 0 })
  }

  async le(donos) {
    const st = await fsp.stat(this.arq)
    this.mtime = st.mtimeMs / 1000
    let pula = false
    if (this.pos === undefined || st.size < this.pos) {
      this.pos = await comeco(this.arq, st.size)
      pula = this.pos > 0
      this.resto = Buffer.alloc(0)
    }
    if (st.size === this.pos) return
    const f = await fsp.open(this.arq, 'r')
    let buf = Buffer.alloc(st.size - this.pos)
    try {
      const { bytesRead } = await f.read(buf, 0, buf.length, this.pos)
      buf = buf.subarray(0, bytesRead)
      this.pos += bytesRead
    } finally {
      await f.close()
    }
    const tudo = Buffer.concat([this.resto, buf])
    const fim = tudo.lastIndexOf(10)
    this.resto = Buffer.from(tudo.subarray(fim + 1))
    if (fim < 0) return
    const linhas = tudo.toString('utf8', 0, fim).split('\n')
    if (pula) linhas.shift()
    for (const l of linhas) this.linha(l, donos)
  }

  linha(l, donos) {
    const cab = l.slice(0, 80)
    const titulo = cab.startsWith('{"type":"ai-title"') || cab.startsWith('{"type":"custom-title"')
    if (!titulo && (cab.startsWith('{"type":"api-') || !l.includes('"type":"assistant"') || !l.includes('"usage"'))) return
    let o
    try {
      o = JSON.parse(l)
    } catch {
      return
    }
    if (titulo) {
      this.titulo = o.customTitle || o.aiTitle || this.titulo
      return
    }
    const m = o.message
    if (o.type !== 'assistant' || !m || !m.usage || m.model === '<synthetic>') return
    const t = Date.parse(o.timestamp) / 1000
    const id = m.id || o.uuid
    if (!t || (donos.has(id) && donos.get(id) !== this.arq)) return
    donos.set(id, this.arq)
    const u = m.usage
    const ctx = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0)
    this.msgs.set(id, { t, peso: peso(m.model || '', u), ctx, novo: u.cache_creation_input_tokens || 0 })
    this.ctx = ctx
    this.maior = Math.max(this.maior, ctx)
    this.modelo = m.model || this.modelo
    for (const b of m.content || []) if (b.type === 'tool_use') {
      this.faz = nomeia(b).diz[1]
      const s = JSON.stringify(b.input) || ''
      this.usos.push([t, `${b.name}${s.length}${s.slice(0, 500)}${s.slice(-100)}`])
    }
  }

  esquece(agora, donos) {
    for (const [id, m] of this.msgs) {
      if (m.t > agora - GUARDA_S) break
      this.msgs.delete(id)
      donos.delete(id)
    }
    while (this.usos.length && this.usos[0][0] < agora - MEDIA_S) this.usos.shift()
  }
}

function sessoes(cfg) {
  const saem = []
  for (const pid of vivosDe(cfg)) {
    const r = json(path.join(cfg, 'sessions', pid + '.json'))
    if (r && r.sessionId && mesmo({ ...r, pid })) saem.push({ ...r, pid, cfg })
  }
  return saem
}

const pastaDe = cwd => cwd.replace(/[^a-zA-Z0-9]/g, '-')
const { PASTA: NOSSA } = require('./titulos')
const robo = r => /^sdk/.test(r.entrypoint || '')

const ESQUECIDA_S = 30 * 86400
const usada = (c, agora) => c.pastas.some(p => { try { return fs.statSync(path.join(p, 'history.jsonl')).mtimeMs / 1000 > agora - ESQUECIDA_S } catch { return false } })

class Medidor {
  constructor(dir, extras = () => [], lerLimite = () => true) {
    Object.assign(this, { dir, extras, lerLimite, arqs: new Map(), donos: new Map(), caminhos: new Map(), metas: new Map(), listas: new Map(), titulos: new Map(), tipos: new Map() })
    this.estado = path.join(dir, 'estado.json')
    this.trava = path.join(dir, 'lider.json')
    this.limites = new Limites(path.join(dir, 'uso.json'))
  }

  janelas(agora) {
    const d = path.join(this.dir, 'janelas')
    let nomes = []
    try {
      nomes = fs.readdirSync(d)
    } catch {
      return []
    }
    return nomes.map(n => path.join(d, n)).filter(p => {
      try {
        return agora - fs.statSync(p).mtimeMs / 1000 <= OCIOSO_S
      } catch {
        return false
      }
    }).map(json).filter(j => j && j.cfg && j.cwd)
  }

  async assume() {
    if (this.rodando) return
    const l = json(this.trava)
    if (l && l.pid !== process.pid && Date.now() / 1000 - l.t < LIDER_S && vivo(l.pid)) return
    this.rodando = true
    fs.mkdirSync(path.join(this.dir, 'janelas'), { recursive: true })
    this.marca()
    await new Promise(r => setTimeout(r, 300))
    if ((json(this.trava) || {}).pid !== process.pid) return void (this.rodando = false)
    this.limites = new Limites(path.join(this.dir, 'uso.json'))
    await this.recente().catch(x => console.error('craude', x))
    this.gira()
  }

  marca() {
    fs.writeFileSync(this.trava, JSON.stringify({ pid: process.pid, t: Date.now() / 1000 }))
  }

  async gira() {
    const agora = Date.now() / 1000
    if (!this.rodando || !this.janelas(agora).length || (json(this.trava) || {}).pid !== process.pid) return this.para()
    try {
      this.marca()
      const e = await this.foto(agora).catch(x => ({ t: agora, erro: x.message }))
      const tmp = this.estado + '.' + process.pid
      fs.writeFileSync(tmp, JSON.stringify(e))
      fs.renameSync(tmp, this.estado)
    } catch (x) {
      console.error('craude', x)
    }
    this.relogio = setTimeout(() => this.gira(), TICK_MS)
  }

  para() {
    clearTimeout(this.relogio)
    this.rodando = false
    this.arqs.clear()
    this.donos.clear()
  }

  async recente() {
    const desde = Date.now() - MEDIA_S * 1000
    for (const cfg of Object.keys(contas(this.extras()).mapa)) {
      const raiz = path.join(cfg, 'projects')
      for (const p of await fsp.readdir(raiz).catch(() => [])) {
        const d = path.join(raiz, p)
        for (const n of await fsp.readdir(d).catch(() => [])) {
          if (!n.endsWith('.jsonl')) continue
          const st = await fsp.stat(path.join(d, n)).catch(() => undefined)
          if (st && st.mtimeMs > desde) this.pega(path.join(d, n), cfg)
        }
      }
    }
  }

  pega(arq, cfg) {
    let a = this.arqs.get(arq)
    if (!a) {
      a = new Arquivo(arq)
      a.cfg = cfg
      this.arqs.set(arq, a)
    }
    return a
  }

  caminho(r) {
    const direto = path.join(r.cfg, 'projects', pastaDe(r.cwd || ''), r.sessionId + '.jsonl')
    if (fs.existsSync(direto)) return direto
    const c = this.caminhos.get(r.sessionId)
    if (c && (c.arq || Date.now() - c.t < 30000)) return c.arq
    let achado
    try {
      const raiz = path.join(r.cfg, 'projects')
      const p = fs.readdirSync(raiz).find(d => fs.existsSync(path.join(raiz, d, r.sessionId + '.jsonl')))
      achado = p && path.join(raiz, p, r.sessionId + '.jsonl')
    } catch {
      achado = undefined
    }
    this.caminhos.set(r.sessionId, { arq: achado, t: Date.now() })
    return achado
  }

  ajudantes(arq, agora, desde = 0) {
    const d = path.join(arq.slice(0, -6), 'subagents')
    let nomes = []
    try {
      nomes = fs.readdirSync(d, { recursive: true })
    } catch {
      return []
    }
    const saem = []
    for (const n of nomes) {
      if (!n.endsWith('.jsonl')) continue
      const p = path.join(d, n)
      const velho = this.metas.get(p)
      if (velho && (velho.fim || agora < velho.ate)) continue
      const st = fs.statSync(p)
      if (st.mtimeMs / 1000 < agora - AJUDANTE_S) {
        this.metas.set(p, { ate: agora + 60 })
        continue
      }
      const meta = json(p.slice(0, -6) + '.meta.json') || {}
      if (meta.finished) this.metas.set(p, { fim: true })
      saem.push({ p, nome: meta.description || 'ajudante', roda: !meta.finished && st.mtimeMs >= desde, uso: meta.toolUseId, desde: Math.round(st.birthtimeMs) || undefined })
    }
    return saem
  }

  dono(r, mains) {
    for (const m of mains.values()) if ((r.cwd || '').includes(m.sessionId)) return m.sessionId
    let pid = r.pid
    for (let i = 0; i < 12 && pid > 1; i++) {
      if (mains.has(pid)) return mains.get(pid).sessionId
      pid = Number(campo(pid, 1))
    }
    return null
  }

  teto(cfg, a, versao) {
    const s = jsonFixo(path.join(cfg, 'settings.json')) || {}
    const curto = /^(1|true|yes|on)$/i.test(String((s.env || {}).CLAUDE_CODE_DISABLE_1M_CONTEXT || ''))
    const longo = !curto && /opus-(4-[7-9]|[5-9])|sonnet-[5-9]|haiku-(5-[5-9]|[6-9])|fable|^deepseek-/.test(a.modelo) || (!curto && !!login(cfg).chave)
    const janela = longo || (!curto && /\[1m\]/.test(a.modelo)) || a.maior > 200000 ? 1000000 : 200000
    const auto = longo && !antiga(versao, '2.1.334') ? 400000 : janela
    const pedida = Number(((s.modelSettings || {})[a.modelo] || {}).autoCompactWindow || s.autoCompactWindow) || auto
    const t = Math.min(pedida, janela) - 33000
    return a.ctx > t + 10000 ? janela - 33000 : t
  }

  async foto(agora) {
    const { mapa, por } = contas(this.extras())
    const janelas = this.janelas(agora)
    const vivas = Object.keys(mapa).flatMap(sessoes).filter(r => r.cwd !== NOSSA)
    const mains = new Map(vivas.filter(r => !robo(r)).map(r => [r.pid, r]))
    if (this.lerLimite()) this.limites.colhe(pastaLeitura(this.dir), mapa, agora)

    const linhas = []
    for (const r of vivas) {
      const arq = this.caminho(r)
      if (!arq) continue
      this.pega(arq, r.cfg)
      linhas.push({ r, arq, tipo: robo(r) ? 'robo' : 'conversa' })
      for (const s of this.ajudantes(arq, agora, r.startedAt)) {
        this.pega(s.p, r.cfg)
        if (s.roda) linhas.push({ r, arq: s.p, tipo: 'ajudante', nome: s.nome, uso: s.uso, desde: s.desde })
      }
    }
    const usados = new Set(linhas.map(l => l.arq))
    for (const [p, a] of this.arqs) {
      try {
        await a.le(this.donos)
      } catch {
        this.arqs.delete(p)
        continue
      }
      a.esquece(agora, this.donos)
      if (!usados.has(p) && a.mtime < agora - GUARDA_S) this.arqs.delete(p)
    }

    const saem = {}
    for (const c of Object.values(por)) {
      saem[c.id] = {
        id: c.id, nome: c.nome, email: c.email, soma: true, semLimite: !c.plano, ...(c.chave ? { chave: c.chave } : {}), desligado: !this.lerLimite(), ...this.limites.ver(c.id, agora),
        min: 0, serie: Array(BARRAS).fill(0), agentes: [], avisos: [], sem_registro: 0,
      }
    }
    for (const a of this.arqs.values()) {
      const C = saem[mapa[a.cfg]]
      if (!C) continue
      for (const m of a.msgs.values()) {
        const atras = agora - m.t
        if (atras < 0) continue
        if (atras < MEDIA_S) C.min += (m.peso * 60) / MEDIA_S
        const de = Math.max(0, Math.floor((atras - VIVO_S) / PASSO_S) + 1)
        for (let i = de; i <= Math.min(BARRAS - 1, Math.floor(atras / PASSO_S)); i++) C.serie[BARRAS - 1 - i] += (m.peso * 60) / VIVO_S
      }
    }
    for (const l of linhas) {
      const C = saem[mapa[l.r.cfg]]
      const a = l.arq && this.arqs.get(l.arq)
      const conversa = l.tipo === 'conversa'
      const ag = {
        id: l.arq || l.r.sessionId, sid: l.r.sessionId, tipo: l.tipo, pid: l.r.pid, entry: l.r.entrypoint || '', pasta: path.basename(l.r.cwd || ''), cwd: l.r.cwd || '',
        nome: l.nome || (a && a.titulo) || (l.r.nameSource !== 'derived' && l.r.name) || 'Nova conversa',
        roda: conversa ? l.r.status === 'busy' : true, espera: l.r.status === 'waiting', dono: l.tipo === 'robo' ? this.dono(l.r, mains) : null, cinzas: 0,
        ctx: a ? a.ctx : null, teto: a && a.modelo ? this.teto(l.r.cfg, a, l.r.version) : null,
        vivo: a ? Math.round([...a.msgs.values()].reduce((t, m) => t + (m.t <= agora && m.t > agora - VIVO_S ? m.peso : 0), 0) * 60 / VIVO_S) : 0,
        min: a ? Math.round([...a.msgs.values()].reduce((t, m) => t + (m.t > agora - MEDIA_S ? m.peso : 0), 0) * 60 / MEDIA_S) : 0,
      }
      if (l.tipo === 'ajudante') Object.assign(ag, { uso: l.uso, desde: l.desde, faz: a && a.faz })
      C.agentes.push(ag)
      if (a) this.avisa(C, ag, a, agora)
    }
    const daJanela = new Set(janelas.map(j => mapa[j.cfg]))
    for (const C of Object.values(saem)) {
      if (!C.chave && (C.semLimite || (C.mudo && !usada(por[C.id], agora))) && !C.agentes.length && !daJanela.has(C.id)) delete saem[C.id]
      C.serie = C.serie.map(Math.round)
      C.min = Math.round(C.min)
      C.agentes.sort((x, y) => y.roda - x.roda || y.min - x.min || (x.id < y.id ? -1 : 1))
    }
    this.gasto = Object.fromEntries(Object.values(saem).map(C => [C.id, C.min]))
    const recentes = {}
    const dirs = new Set([...janelas.map(j => j.cfg), ...Object.keys(mapa).filter(p => saem[mapa[p]])])
    for (const cwd of new Set(janelas.flatMap(j => (j.pasta ? [j.cwd, j.pasta] : [j.cwd])))) for (const cfg of dirs) recentes[cfg + '|' + cwd] = await this.recentes({ cfg, cwd }, vivas, agora)
    return { t: Date.now() / 1000, contas: saem, mapa, recentes }
  }

  avisa(C, ag, a, agora) {
    const poe = texto => C.avisos.push({ nivel: 2, id: ag.id, nome: ag.nome, texto })
    const vezes = {}
    for (const [, u] of a.usos) vezes[u] = (vezes[u] || 0) + 1
    const mais = Math.max(0, ...Object.values(vezes))
    if (mais >= REPETE) poe(`repetiu a mesma ação ${mais} vezes em 10 min`)
    const ult = [...a.msgs.values()].filter(m => m.t > agora - MEDIA_S).slice(-4)
    if (ult.length === 4 && ult.every(m => m.ctx > 60000 && m.novo > m.ctx / 2)) poe('está relendo tudo do zero, isso gasta muito')
  }

  async recentes(j, vivas, agora) {
    const d = path.join(j.cfg, 'projects', pastaDe(j.cwd))
    const st = await fsp.stat(d).catch(() => undefined)
    if (!st) return []
    let c = this.listas.get(d)
    if (!c || c.m !== st.mtimeMs || agora - c.t > 60) {
      const itens = []
      for (const n of await fsp.readdir(d)) {
        if (!n.endsWith('.jsonl')) continue
        const s = await fsp.stat(path.join(d, n)).catch(() => undefined)
        if (s) itens.push([s.mtimeMs, path.join(d, n)])
      }
      c = { m: st.mtimeMs, t: agora, itens: itens.sort((a, b) => b[0] - a[0]) }
      this.listas.set(d, c)
    }
    const saem = []
    for (const [m, p] of c.itens) {
      if (saem.length === RECENTES) break
      const sid = path.basename(p, '.jsonl')
      const r = vivas.find(v => v.sessionId === sid)
      const nome = await this.titulo(p, m)
      if (nome === null || (!nome && !r)) continue
      saem.push({ sid, nome: nome || 'Nova conversa', t: Math.round(m / 1000), pid: r && r.pid, entry: (r && r.entrypoint) || '', roda: !!r && r.status === 'busy' })
    }
    return saem
  }

  async titulo(p, m) {
    const c = this.titulos.get(p)
    if (c && c.m === m) return c.nome
    const f = await fsp.open(p, 'r')
    let cab
    let fim
    try {
      const { size } = await f.stat()
      const le = async (de, n) => {
        const b = Buffer.alloc(Math.min(n, size - de))
        await f.read(b, 0, b.length, de)
        return b.toString('utf8')
      }
      cab = await le(0, 65536)
      fim = await le(Math.max(0, size - (512 << 10)), 512 << 10)
    } finally {
      await f.close()
    }
    let nome = ''
    if (/"entrypoint":"sdk/.test(cab)) nome = null
    else {
      for (const re of [/^\{"type":"custom-title".*$/gm, /^\{"type":"ai-title".*$/gm, /^\{"type":"last-prompt".*$/gm]) {
        const l = (fim.match(re) || []).pop()
        try {
          const o = l && JSON.parse(l)
          nome = (o && (o.customTitle || o.aiTitle || o.lastPrompt)) || ''
        } catch {
          nome = ''
        }
        if (nome) break
      }
      nome = nome.replace(/\s+/g, ' ').slice(0, 120)
    }
    this.titulos.set(p, { m, nome })
    return nome
  }
}

module.exports = { Medidor, REF, peso }
