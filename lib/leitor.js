const cp = require('child_process')
const fs = require('fs')
const path = require('path')
const { barrada, Espera, TAG } = require('./fila')
const obra = require('./obra')
const { dita, k } = require('./contexto')

const PEDACO = 4 << 20
const TETO_LEITURA = 64 << 20
const TETO_SOZINHO = 16 << 20
const SAIDA_MAX = 4000
const ESFORCOS = ['low', 'medium', 'high', 'xhigh', 'max']
const OUTRO_TIPO = /^\{"type":"(?!user"|assistant"|system"|queue-operation"|attachment"|ai-title"|permission-mode")/

const corta = (s, n) => (s.length > n ? s.slice(0, n) + '\n…' : s)
const limpa = s => s.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '').replace(/<(system-reminder|ide_\w+)>[\s\S]*?<\/\1>/g, '').trim()
const solta = s => Buffer.from(s).toString()
const tag = (s, n) => (s.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)) || [])[1]
const base = p => String(p || '').split('/').pop()
const semHtml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
const doc = p => (/[\\/]plans[\\/][^\\/]+-of-[0-9a-f-]{36}\.md$/.test(p || '') ? 'o plano' : base(p))
const texto = c => (typeof c === 'string' ? c : (c || []).filter(b => b.type === 'text').map(b => b.text).join('\n'))

function passo(b) {
  const i = b.input || {}
  switch (b.name) {
    case 'Bash':
      return ['comando', i.description || String(i.command || '').split('\n')[0], i.command]
    case 'Read':
      return ['leitura', base(i.file_path), i.file_path]
    case 'Edit':
      return ['edição', doc(i.file_path), i.file_path, { de: corta(String(i.old_string || ''), SAIDA_MAX), para: corta(String(i.new_string || ''), SAIDA_MAX) }]
    case 'Write':
      return ['edição', doc(i.file_path), i.file_path, { de: '', para: corta(String(i.content || ''), SAIDA_MAX) }]
    case 'NotebookEdit':
      return ['edição', base(i.notebook_path), i.notebook_path, { de: '', para: corta(String(i.new_source || ''), SAIDA_MAX) }]
    case 'Grep':
    case 'Glob':
      return ['busca', i.pattern, i.path]
    case 'WebSearch':
    case 'WebFetch':
      return ['pesquisa', i.query || i.url, i.prompt]
    case 'AskUserQuestion':
      return ['pergunta', ((i.questions || [])[0] || {}).question, '']
    case 'ExitPlanMode':
      return ['outra ação', 'Apresentou um plano', '']
    case 'Agent':
    case 'Task':
      return ['ajudante', i.description, i.prompt]
    default:
      return ['outra ação', i.description || b.name.replace(/^mcp__/, '').replace(/__/g, ' · '), JSON.stringify(i, null, 1)]
  }
}

const avisos = (txt, meio) => txt.split(/(?=<task-notification>)/).filter(x => x.trim() && !/<summary>Artifact comments sent to Claude no longer/.test(x)).map(x => aviso(x, meio))
function aviso(txt, meio) {
  const s = (tag(txt, 'summary') || '').trim()
  const erro = /\bfailed\b|exit code [1-9]/.test(s)
  return { k: 'fundo', txt: (s.match(/"([\s\S]+)"/) || [0, s])[1], erro, meio, ...obra.recado(txt) }
}

function comeca(o) {
  const h = [].concat((o.toolUseResult || {}).structuredPatch)[0]
  return h && h.newStart && Array.isArray(h.lines) ? { lin: h.newStart + Math.max(0, h.lines.findIndex(l => l[0] !== ' ')) } : {}
}

const FECHOU = /^(\w+ dialog dismissed|Closed memory|(Resume|Export) cancelled)$/
const DITOS = [
  [/^(Not enough|No) messages to compact/, () => 'Ainda não há o que resumir nesta conversa.'],
  [/^Compaction cancell?ed/, () => 'O resumo parou no meio. A conversa continua inteira.'],
  [/^Session renamed to: (.+)/, m => `A conversa agora se chama ${m[1]}`],
  [/^Running in the background as @/, () => 'Trabalhando ao fundo. O resultado aparece aqui.'],
  [/^Goal set: /, () => 'O Claude só para quando chegar ao objetivo, mesmo depois de Parar. Para desistir: /goal clear'],
  [/^Goal cleared: /, () => 'Objetivo desligado'],
  [/^Nothing to recap yet/, () => 'Ainda não há o que contar desta conversa.'],
  [/^Turned on plan mode/, () => 'Modo plano ligado: ele planeja antes de mexer.'],
  [/^(Already|Now) in plan mode/, () => 'O modo plano já está ligado.'],
  [/^Branched session/, () => 'Você está na cópia. A conversa de antes ficou em “Últimas conversas”.'],
  [/^Conversation exported to:? (.+)/, m => `Conversa salva em ${m[1]}`],
  [/^Couldn't export conversation: the file already exists/, () => 'Já existe um arquivo com esse nome. Escreva outro.'],
  [/^Copied to clipboard/, () => 'Última resposta copiada.'],
  [/^No assistant message to copy/, () => 'Ainda não há resposta para copiar.'],
  [/^Reloaded( skills)?: /, () => 'Comandos e habilidades lidos de novo.'],
  [/^⑂ forked /, () => 'Um ajudante começou essa tarefa. O resultado aparece aqui.'],
  [/^The diff panel shows git changes/, () => 'Esta pasta não usa git: não há mudanças para mostrar.'],
  [/^Shell command failed for pattern [^]*not a git repository/i, () => 'O comando não começou: ele confere o que mudou no git, e esta pasta não usa git.'],
  [/^Shell command failed for pattern [^]*origin\/HEAD/, () => 'O comando não começou: o git deste projeto não sabe qual é a versão principal dele no servidor. Mande !git remote set-head origin -a e tente de novo.'],
]

function deUsuario(o) {
  const c = o.message.content
  const itens = []
  if (Array.isArray(c)) {
    for (const b of c) {
      if (b.type !== 'tool_result') continue
      const saida = limpa(texto(b.content))
      itens.push({ k: 'res', id: b.tool_use_id, erro: !!b.is_error, saida: corta(saida, SAIDA_MAX), ...obra.fim(b, saida, o), ...comeca(o), ...((o.toolUseResult || {}).plan ? { plano: o.toolUseResult.plan } : {}) })
      const motivo = b.is_error && (saida.match(/^The user doesn't want to proceed[\s\S]*?the user said:\n([\s\S]+)/) || [])[1]
      if (motivo) itens.push({ k: 'voce', txt: motivo, imgs: 0, meio: true })
    }
    if (itens.length) return itens
  }
  const cru = texto(c)
  if (o.isMeta && /^## Context Usage/.test(cru)) return [{ k: 'fala', txt: cru, mostra: true, local: true }]
  if (o.isMeta || o.isCompactSummary) return []
  if (/^\s*<task-notification>/.test(cru)) return avisos(cru, false)
  const cmd = tag(cru, 'command-name')
  if (/^\/?(effort|model|remote-control|compact|autocompact)$/.test((cmd || '').trim())) return []
  if (/^\/?clear$/.test((cmd || '').trim())) return [{ k: 'aviso', txt: 'Conversa limpa' }]
  if (cmd) return [{ k: 'aviso', txt: `Você usou ${cmd.trim()} ${(tag(cru, 'command-args') || '').trim()}`.trim(), ...(/^\s*<command-message>/.test(cru) && { pede: true }) }]
  const troca = cru.match(/^\s*<local-command-stdout>Set (?:effort level|model) to `?([^`(:<]+?)`?(?: \(|:| and |<)/)
  if (troca) return [{ k: 'troca', valor: troca[1].trim() }]
  const ultra = cru.match(/^\s*<local-command-stdout>Ultracode (on|off)\b/)
  if (ultra) return [{ k: 'troca', ultra: ultra[1] }]
  const ruim = tag(cru, 'local-command-stderr')
  const saida = limpa(tag(cru, 'local-command-stdout') || ruim || '').replace(/^Error: /, '')
  if (/^(Error during compaction|Error compacting|Compaction (failed|blocked))/.test(saida)) return [{ k: 'erro', txt: saida, t: Date.parse(o.timestamp) || 0 }]
  if (FECHOU.test(saida)) return []
  for (const [e, diz] of DITOS) {
    const m = e.exec(saida)
    if (m) return [{ k: 'aviso', txt: diz(m), aoFundo: /^Running/.test(saida) }]
  }
  const janela = dita(saida)
  if (janela) return janela
  if (saida && saida !== '(no content)' && !saida.includes('⛁')) return [{ k: 'fala', txt: saida, mostra: true, local: true, ...(ruim ? { ruim: true } : {}) }]
  if (/^\s*<bash-input>/.test(cru)) return [{ k: 'casca', id: o.uuid, txt: (tag(cru, 'bash-input') || '').trim() }]
  if (/^\s*<bash-std/.test(cru)) return [{ k: 'res', id: o.parentUuid, erro: false, saida: corta(semHtml(limpa([tag(cru, 'bash-stdout'), tag(cru, 'bash-stderr')].filter(Boolean).join('\n'))), SAIDA_MAX) }]
  if (/^\s*<(local-command|bash-)/.test(cru)) return []
  if (/^\[Request interrupted/.test(cru)) return [{ k: 'aviso', txt: 'Você mandou parar', parou: true }]
  const imgs = Array.isArray(c) ? c.filter(b => b.type === 'image').length : 0
  const txt = limpa(cru.replace(TAG, ''))
  return txt || imgs ? [{ k: 'voce', txt, imgs }] : []
}

const achado = (x, n) => `${n + 1}. ${x.severity === 'important' ? '**Importante:** ' : ''}\`${x.file}${x.line ? ':' + x.line : ''}\` ${x.summary}\n\n   **Quando acontece:** ${x.failure_scenario}`
const saoAchados = l => Array.isArray(l) && l.every(x => x && ['file', 'summary', 'failure_scenario'].every(k => typeof x[k] === 'string'))
const achados = l => (l.length ? l.map(achado).join('\n\n') : 'A revisão não achou nenhum problema.')
const legivel = (txt, revisa) => txt.replace(/```json\s*(\[[\s\S]*?\])\s*```/g, (como, j) => {
  try {
    const l = JSON.parse(j)
    return saoAchados(l) && (l.length || revisa) ? achados(l) : como
  } catch {
    return como
  }
})

function converte(o) {
  if (o.isSidechain) return []
  if (o.type === 'user' && o.message) return deUsuario(o)
  if (o.type === 'assistant' && o.message) {
    if (o.message.model === '<synthetic>' && !o.isApiErrorMessage) return []
    const itens = []
    for (const b of o.message.content || []) {
      if (b.type === 'text' && b.text.trim()) itens.push(o.isApiErrorMessage ? { k: 'erro', txt: b.text.trim(), t: Date.parse(o.timestamp) || 0 } : { k: 'fala', txt: b.text.trim(), t: Date.parse(o.timestamp) || 0 })
      else if (b.type === 'tool_use' && b.name === 'SendUserFile') itens.push({ k: 'fala', txt: [(b.input || {}).caption, ...[].concat((b.input || {}).files || []).map(f => '`' + f + '`')].filter(Boolean).join('\n\n'), mostra: true })
      else if (b.type === 'tool_use' && b.name === 'ReportFindings' && saoAchados((b.input || {}).findings)) itens.push({ k: 'fala', txt: achados(b.input.findings), mostra: true })
      else if (b.type === 'tool_use') {
        const [grupo, nome, det, dif] = passo(b)
        itens.push({ k: 'passo', id: b.id, t: Date.parse(o.timestamp) || 0, grupo, nome: corta(String(nome || b.name), 160), det: corta(String(det || ''), SAIDA_MAX), dif, perg: b.name === 'AskUserQuestion' ? (b.input || {}).questions : undefined, ...obra.nomeia(b), ...(b.name === 'ExitPlanMode' && String((b.input || {}).plan || '').trim() ? { plano: true, txt: b.input.plan } : {}) })
      }
    }
    return itens
  }
  if (o.type === 'attachment' && o.attachment && o.attachment.type === 'queued_command') {
    const a = o.attachment
    const txt = limpa(texto(a.prompt).replace(TAG, ''))
    if (/^<task-notification>/.test(txt)) return avisos(txt, true)
    return txt && !a.isMeta ? [{ k: 'voce', txt, imgs: 0, meio: true }] : []
  }
  if (o.type === 'system') {
    if (o.subtype === 'turn_duration') return [{ k: 'fim', ms: o.durationMs }]
    if (o.subtype === 'local_command') return deUsuario({ timestamp: o.timestamp, message: { content: String(o.content || '') } })
    if (o.subtype === 'informational' && /^Unknown command: /.test(o.content)) return [{ k: 'aviso', txt: `O Claude não conhece o comando ${o.content.slice(17).split(/[\s.]/)[0]}` }]
    const b = barrada(o)
    if (b) return [{ k: 'aviso', txt: `Sua mensagem não foi enviada. Uma regra sua barrou:\n${b.porque}`, barrou: true }]
    if (o.subtype === 'compact_boundary') return [{ k: 'aviso', txt: 'Conversa resumida para liberar espaço' }]
  }
  return []
}

function arquivo(cfg, cwd, sid, longe = true) {
  const raiz = path.join(cfg, 'projects')
  const direto = path.join(raiz, cwd.replace(/[^a-zA-Z0-9]/g, '-'), sid + '.jsonl')
  if (fs.existsSync(direto)) return direto
  if (!longe) return undefined
  try {
    for (const d of fs.readdirSync(raiz)) {
      const f = path.join(raiz, d, sid + '.jsonl')
      if (fs.existsSync(f)) return f
    }
  } catch {
    return undefined
  }
  return undefined
}

function seguro(o) {
  try {
    return converte(o)
  } catch {
    return []
  }
}

function pastaDaFala(arq) {
  let txt = ''
  try {
    const fd = fs.openSync(arq, 'r')
    try {
      const b = Buffer.alloc(256 << 10)
      txt = b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, 0))
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return undefined
  }
  const nome = path.basename(path.dirname(arq))
  for (const [, c] of txt.matchAll(/"cwd":("(?:[^"\\]|\\.)*")/g)) {
    try {
      const p = JSON.parse(c)
      if (p.replace(/[^a-zA-Z0-9]/g, '-') === nome && fs.statSync(p).isDirectory()) return p
    } catch {
      continue
    }
  }
  return undefined
}

const SEM_LINHA = /^\s*(<(task-notification|local-command-|bash-std)|\[Request interrupted)/
function naLista(o) {
  try {
    const a = o.type === 'attachment' ? o.attachment : o
    if (a.isMeta || o.isCompactSummary || SEM_LINHA.test(texto(o.message ? o.message.content : a.prompt))) return false
    return !a.origin || a.origin.kind === 'human' || null
  } catch {
    return null
  }
}
const leu = u => (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0)
const temResultado = o => Array.isArray(o.message.content) && o.message.content.some(b => b && b.type === 'tool_result')

class Leitor {
  constructor(cfg, cwd, sid) {
    Object.assign(this, { cfg, cwd, sid, itens: [], n: 0, ctx: 0, modelo: '', esforco: undefined, modo: '', dito: '', trocas: 0, titulo: '', ultra: false, ultraT: 0, recado: '' })
    this.zera()
  }

  zera() {
    this.vistos = new Set()
    this.pend = new Map()
    this.itens = []
    this.n = 0
    this.pensou = []
    this.pz = 0
    this.pos = undefined
    this.inicio = 0
    this.de = 0
    this.resto = Buffer.alloc(0)
    this.espera = new Espera()
    this.nos = new Map()
    this.pontos = []
    this.ligado = false
    this.pedido = { desde: 0, tokens: 0 }
  }

  abre(tam = PEDACO, de) {
    this.arq = this.arq || arquivo(this.cfg, this.cwd, this.sid, Date.now() - (this.olhou || 0) > 5000 && (this.olhou = Date.now()))
    if (!this.arq) return []
    const total = fs.statSync(this.arq).size
    const v = this.volta
    this.volta = undefined
    for (;;) {
      this.zera()
      this.inicio = this.pos = de ?? Math.max(0, total - tam)
      this.novos(true)
      if (de !== undefined) break
      const pedidos = this.itens.filter(i => i.k === 'voce').length
      if (pedidos >= 3 || !this.inicio || tam >= TETO_SOZINHO) break
      tam *= 2
    }
    this.tam = tam
    if (v) this.voltaPara(v.uuid, v.pid)
    this.refez = false
    return this.itens
  }

  async ultraDeAntes(desde) {
    const MARCA = Buffer.from('<local-command-stdout>Ultracode o')
    const f = await fs.promises.open(this.arq, 'r')
    try {
      let resto = Buffer.alloc(0)
      for (let fim = Math.min((await f.stat()).size, this.inicio + (1 << 20)); fim > 0;) {
        const de = Math.max(0, fim - PEDACO), novo = Buffer.alloc(fim - de)
        await f.read(novo, 0, novo.length, de)
        const b = Buffer.concat([novo, resto]), corte = de ? b.indexOf(10) + 1 : 0
        for (let i = b.lastIndexOf(MARCA); i >= corte && i >= 0; i = i ? b.lastIndexOf(MARCA, i - 1) : -1) {
          const z = b.indexOf(10, i)
          try {
            const o = JSON.parse(b.toString('utf8', b.lastIndexOf(10, i) + 1, z < 0 ? b.length : z)), u = converte(o).find(x => x.ultra)
            if (u) return Date.parse(o.timestamp) > desde ? { t: Date.parse(o.timestamp), sim: u.ultra === 'on' } : undefined
          } catch {}
        }
        const [, t] = /"timestamp":"([^"]+)"/.exec(b.toString('utf8', corte, Math.min(b.length, corte + (1 << 16)))) || []
        if (t && Date.parse(t) < desde) return
        resto = corte || !de ? b.subarray(0, corte) : b
        fim = de
      }
    } finally {
      await f.close()
    }
  }

  anteriores() {
    return this.abre(Math.min(TETO_LEITURA, (this.tam || PEDACO) * 4))
  }

  temAntes() {
    return this.inicio > 0 && this.tam < TETO_LEITURA
  }

  alcanca(t) {
    const longe = () => this.inicio > 0 && !(this.de && this.de <= t)
    while (longe() && this.temAntes()) this.anteriores()
    return !longe()
  }

  voltaPara(uuid, pid) {
    const i = this.itens.find(x => x.uuid === uuid)
    if (!i) return
    this.volta = { uuid, pid, n: i.n }
    this.corta(i.n, Math.max(0, this.pontos.findIndex(p => p.uuid === uuid)))
  }

  solta() {
    this.volta = undefined
    this.abre(this.tam)
    this.refez = true
  }

  corta(n, p) {
    this.itens = this.itens.filter(i => i.n < n)
    this.pensou = this.pensou.filter(x => x.n < n)
    this.pz = 0
    this.pontos.length = Math.min(p, this.pontos.length)
    this.pend.clear()
    this.refez = true
  }

  ramo(o) {
    const acima = o.parentUuid ? this.nos.get(o.parentUuid) || (this.inicio > 0 ? [0, 0] : undefined) : [0, 0]
    if (!this.ligado || !acima) return true
    const v = this.volta
    this.volta = undefined
    if (v && acima[0] > v.n) return false
    const u = this.itens.at(-1)
    if (u && u.n >= acima[0]) this.corta(...acima)
    return !!this.itens.length || !this.inicio
  }

  resumiu(m, aviso) {
    if (this.peso === undefined) {
      const fd = fs.openSync(this.arq, 'r')
      try {
        const b = Buffer.alloc(1 << 20)
        const l = b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, 0)).split('\n').slice(0, -1).filter(x => x.includes('"type":"assistant"') && x.includes('"input_tokens"')).map(x => JSON.parse(x)).find(o => !o.isSidechain && o.message && leu(o.message.usage || {}))
        this.peso = l ? leu(l.message.usage) : 0
      } catch {
        this.peso = 0
      } finally {
        fs.closeSync(fd)
      }
    }
    const fica = this.peso + (m.postTokens || 0)
    if (!this.peso || !(m.preTokens > fica)) return
    this.ctx = fica
    aviso.txt = `Conversa resumida: tinha ${k(m.preTokens)}, ficou com cerca de ${k(fica)}`
  }

  novos(abrindo) {
    if (!this.arq) return this.abre()
    const total = fs.statSync(this.arq).size
    if (this.pos === undefined || total < this.pos) return this.abre()
    if (total === this.pos) return []
    const buf = Buffer.alloc(total - this.pos)
    const fd = fs.openSync(this.arq, 'r')
    let lidos
    try {
      lidos = fs.readSync(fd, buf, 0, buf.length, this.pos)
    } finally {
      fs.closeSync(fd)
    }
    const pulaPrimeira = this.inicio > 0 && this.pos === this.inicio
    this.pos += lidos
    const tudo = this.resto.length ? Buffer.concat([this.resto, buf.subarray(0, lidos)]) : buf.subarray(0, lidos)
    const fim = tudo.lastIndexOf(10)
    this.resto = Buffer.from(tudo.subarray(fim + 1))
    if (fim < 0) return []
    const antes = this.n
    const marca = l => {
      const u = l.lastIndexOf('"uuid":"') + 8
      const id = solta(l.slice(u, l.indexOf('"', u)))
      if (u > 7 && !this.nos.has(id)) this.nos.set(id, [this.n, this.pontos.length])
    }
    for (let de = pulaPrimeira ? tudo.indexOf(10) + 1 : 0, ate; de <= fim; de = ate + 1) {
      ate = tudo.indexOf(10, de)
      const l = tudo.toString('utf8', de, ate)
      if (!l) continue
      const cab = l.slice(0, 60)
      if (OUTRO_TIPO.test(cab) || (l.includes('"type":"attachment"') && !l.includes('"queued_command"'))) {
        marca(l)
        continue
      }
      let o
      try {
        o = JSON.parse(l)
      } catch {
        marca(l)
        continue
      }
      if (!o) continue
      this.de = this.de || Date.parse(o.timestamp) || 0
      if (o.type === 'ai-title') this.titulo = o.aiTitle || this.titulo
      if (o.type === 'permission-mode') this.modo = o.permissionMode || this.modo
      if (o.uuid) {
        if (this.vistos.has(o.uuid)) continue
        this.vistos.add(o.uuid)
        this.ligado = this.ligado || this.nos.has(o.parentUuid)
        const dele = o.type === 'user' && !o.isSidechain && !!o.message && !temResultado(o)
        if (dele && o.parentUuid !== undefined && !this.ramo(o) && !abrindo) {
          this.solta()
          return this.itens
        }
        const lista = dele || (o.attachment && o.attachment.type === 'queued_command') ? naLista(o) : o.subtype === 'compact_boundary' && null
        if (lista !== false) this.pontos.push({ uuid: o.uuid, t: Date.parse(o.timestamp) || 0, certo: !!lista })
      }
      const u = o.type === 'assistant' && !o.isSidechain && o.message && o.message.model !== '<synthetic>' && o.message.usage
      if (u) {
        this.ctx = leu(u)
        this.modelo = o.requestedModel || o.message.model || this.modelo
        const p = this.pedido, n = u.output_tokens || 0
        p.tokens += n - (p.id === o.message.id ? p.n : 0)
        Object.assign(p, { id: o.message.id, n })
        this.dito = ''
        this.respondeu = o.uuid || o.timestamp
        this.respondeuEm = Date.parse(o.timestamp) || 0
        const g = u.cache_creation || {}
        this.guarda = g.ephemeral_1h_input_tokens ? 3600 : g.ephemeral_5m_input_tokens ? 300 : this.guarda
        this.esforco = o.effort || ''
      }
      if (!o.isSidechain && o.message && ((o.type === 'assistant' && (o.message.model !== '<synthetic>' || o.isApiErrorMessage)) || (o.type === 'user' && temResultado(o)))) this.pedido.ult = Date.parse(o.timestamp) || 0
      if (o.type === 'user' && o.permissionMode) this.modo = o.permissionMode
      if (l.includes('<command-name>')) this.calado = /<command-name>\/?(effort|model|remote-control|compact|clear)</.test(l)
      if (l.includes('<command-name>')) this.nosso = /<command-name>\/?autocompact<.*<command-args>0/.test(l)
      const itens = this.nosso && l.includes('<local-command-stdout>') ? [] : seguro(o)
      if (o.compactMetadata && itens[0]) this.resumiu(o.compactMetadata, itens[0])
      if (!o.isSidechain) this.espera.ouve(o, itens)
      if (o.type === 'assistant' && !o.isSidechain && o.message && Array.isArray(o.message.content)) for (const b of o.message.content) if (b && b.type === 'thinking' && String(b.thinking || '').trim()) {
        this.pensou.push({ n: this.n, t: Date.parse(o.timestamp) || 0, txt: corta(String(b.thinking).trim(), SAIDA_MAX * 2) })
        if (this.pensou.length > 400) this.pensou.shift()
        this.pz++
      }
      for (const i of itens) {
        if (i.k === 'fala' && String(i.txt).includes('```json')) i.txt = legivel(i.txt, /\/code-review\b/.test((this.itens.findLast(x => x.k === 'voce' || x.pede) || {}).txt))
        if (i.k === 'voce') this.calado = false
        if (i.local && this.calado && !i.ruim) continue
        const hora = Date.parse(o.timestamp) || 0
        if (i.k === 'voce' || i.k === 'casca') {
          const p = this.pedido
          if (p.desde && p.tokens) i.antes = { ms: p.ms || Math.max(0, (i.meio ? hora : p.ult || hora) - p.desde), tokens: p.tokens }
          this.pedido = { desde: hora, tokens: 0, ms: 0, id: p.id, n: p.n }
        }
        if (i.k === 'fim' || i.parou) {
          const p = this.pedido
          const durou = Math.max(0, hora - p.desde)
          p.ms = i.parou ? durou : (p.ms || 0) + Math.min(i.ms || 0, durou)
          if (p.desde && p.tokens) i.gastou = { ms: p.ms, tokens: p.tokens }
        }
        if (i.k === 'voce' && !abrindo) this.recado = ''
        if (i.k === 'troca') {
          if (i.janela) this.janela = abrindo ? undefined : i.janela
          else if (i.ultra) Object.assign(this, { ultra: i.ultra === 'on', ultraT: Date.parse(o.timestamp) || 0 })
          else if (ESFORCOS.includes(i.valor)) this.esforco = i.valor
          else this.dito = i.valor
          this.trocas++
          continue
        }
        if (i.k === 'passo') this.pend.set(i.id, i)
        else if (i.k === 'res') this.pend.delete(i.id)
        else if (i.k === 'voce' && !i.meio) this.pend.clear()
        if (i.k === 'fundo') i.t = Date.parse(o.timestamp) || 0
        this.itens.push(Object.assign(i, { n: this.n++, ...(this.pz ? { pz: this.pz } : {}), ...(o.uuid && i.k === 'voce' && !i.meio ? { uuid: o.uuid } : {}) }))
        this.pz = 0
      }
      if (o.uuid) this.nos.set(o.uuid, [this.n, this.pontos.length])
    }
    return this.itens.filter(i => i.n >= antes)
  }
}

function registro(cfg, pid) {
  try {
    return JSON.parse(fs.readFileSync(path.join(cfg, 'sessions', pid + '.json'), 'utf8'))
  } catch {
    return undefined
  }
}

function vivo(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return e.code === 'EPERM'
  }
}

function campos(pid) {
  try {
    return fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(')').pop().trim().split(' ')
  } catch {
    return []
  }
}
const campo = (pid, n) => campos(pid)[n]

const MAC = process.platform === 'darwin'
let tabela = { t: 0, de: new Map() }
function processos(vale) {
  if (!MAC || Date.now() - tabela.t < vale) return tabela.de
  tabela = { t: Date.now(), de: new Map() }
  try {
    const l = cp.execFileSync('ps', ['-ax', '-o', 'pid=', '-o', 'ppid=', '-o', 'lstart='], { encoding: 'utf8', timeout: 3000, env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' }, stdio: ['ignore', 'pipe', 'ignore'] })
    for (const [, pid, pai, desde] of l.matchAll(/^ *(\d+) +(\d+) +(.+?) *$/gm)) tabela.de.set(Number(pid), { pai: Number(pai), desde: Date.parse(desde + ' UTC') })
  } catch {
  }
  return tabela.de
}
const processo = pid => processos(60000).get(pid) || processos(1000).get(pid) || {}
const pai = pid => Number(campo(pid, 1)) || processo(pid).pai || 0

function mesmo(r) {
  if (!r || !r.pid || !vivo(r.pid)) return false
  const c = campos(r.pid)
  if (c[0] === 'Z') return false
  const inicio = c[19]
  if (processo(r.pid).desde > r.startedAt + 300000) return false
  return !(inicio && r.procStart && String(r.procStart) !== inicio)
}

const listas = new Map()
function vivosDe(cfg) {
  const d = path.join(cfg, 'sessions')
  let m
  try {
    m = fs.statSync(d).mtimeMs
  } catch {
    return []
  }
  const agora = Date.now()
  let l = listas.get(cfg)
  if (!l || l.m !== m || l.t - m < 2000) {
    try {
      l = { m, t: agora, pids: new Set(fs.readdirSync(d).map(n => /^\d+\.json$/.test(n) && parseInt(n, 10)).filter(Boolean)), mortos: new Set(), tm: agora }
    } catch {
      return []
    }
    listas.set(cfg, l)
  }
  if (process.platform === 'linux') return (l.vivos = l.vivos ? l.vivos.filter(vivo) : fs.readdirSync('/proc').map(Number).filter(p => l.pids.has(p)))
  if (agora - l.tm > 60000) Object.assign(l, { mortos: new Set(), tm: agora })
  return [...l.pids].filter(p => !l.mortos.has(p) && (vivo(p) || (l.mortos.add(p), false)))
}

function vivoDe(cfg, sid) {
  for (const pid of vivosDe(cfg)) {
    const r = registro(cfg, pid)
    if (r && r.sessionId === sid && mesmo({ ...r, pid })) return r
  }
  return undefined
}

function temClaude(pid, contas, fundo = 3) {
  if (!pid) return false
  if (contas.some(c => fs.existsSync(path.join(c, 'sessions', pid + '.json')))) return true
  if (!fundo) return false
  let filhos = []
  try {
    filhos = MAC ? [...processos(8000)].filter(([, p]) => p.pai === pid).map(([f]) => f) : fs.readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim().split(' ').map(Number)
  } catch {
    return false
  }
  return filhos.some(f => temClaude(f, contas, fundo - 1))
}

function noDisco(ref, cwd, casa) {
  if (process.platform === 'win32') return /^[\\/]{2}/.test(ref) ? undefined : path.resolve(cwd, ref.replace(/^~(?=[\\/])/, casa))
  const win = ref.match(/^([A-Za-z]):[\\/](.*)$/)
  return win ? `/mnt/${win[1].toLowerCase()}/${win[2].replace(/\\/g, '/')}` : path.resolve(cwd, ref.replace(/^~(?=\/)/, casa))
}

const IMG = /\.(png|jpe?g|gif|webp|svg)$/i
const DOC = /\.(pdf|html?|csv|xlsx?|docx?|pptx?|mp4|webm|mp3|wav|md|txt|zip)$/i
const VISTAS_MAX = 8
function acharVistas(refs, cwd, casa) {
  const saem = []
  const poe = v => saem.some(x => x.arq === v.arq) || saem.push(v)
  for (const ref of refs) {
    const arq = noDisco(ref, cwd, casa)
    if (!arq) continue
    let st
    try {
      st = fs.statSync(arq)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      const fotos = fs.readdirSync(arq).filter(n => IMG.test(n)).sort()
      if (!fotos.length) continue
      fotos.slice(0, VISTAS_MAX).forEach(n => poe({ tipo: 'img', arq: path.join(arq, n), nome: n }))
      poe({ tipo: 'pasta', arq, nome: path.basename(arq), mais: Math.max(0, fotos.length - VISTAS_MAX) })
    } else if (IMG.test(arq)) poe({ tipo: 'img', arq, nome: path.basename(arq), v: Math.round(st.mtimeMs) })
    else if (DOC.test(arq)) poe({ tipo: /\.html?$/i.test(arq) ? 'html' : 'doc', arq, nome: path.basename(arq) })
  }
  return saem
}

module.exports = { ESFORCOS, arquivo, campo, pastaDaFala, vivosDe, mesmo, vivo, noDisco, pai, acharVistas, Leitor, converte, limpa, texto, registro, vivoDe, temClaude }
