const base = p => String(p || '').split(/[\\/]/).filter(Boolean).pop() || ''
const curto = (s, n = 60) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t
}
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1)

const ANTES = /^(?:[A-Za-z_]\w*=\S*\s+|(?:sudo|time|nohup|exec|command|env|rtk|nice(?:\s+-n?\s*\d+)?|npx(?:\s+(?:-y|--yes))?|bunx|pnpm\s+(?:exec|dlx)|poetry\s+run|uv\s+run(?:\s+--(?:extra|with|group)\s+\S+|\s+--\S+)*|timeout(?:\s+-\S+)*\s+\S+)\s+)+/
const alvos = s => s.split(/\s+/).slice(1).filter(x => x && !x.startsWith('-') && !/^\d?[<>&]/.test(x))
const arquivo = s => { const a = alvos(s).filter(x => /\.\w+$|[\\/]\w/.test(x) && !/[$*{]/.test(base(x))).pop(); return a ? curto(base(a), 40) : '' }
const site = s => { const m = String(s).match(/https?:\/\/([^\s/"'?#:]+)/); return m ? m[1].replace(/^www\./, '') : '' }
const leu = a => (a ? [`Leu ${a}`, `Lendo ${a}`] : ['Leu um arquivo', 'Lendo um arquivo'])
const rodou = a => [`Rodou ${a}`, `Rodando ${a}`]
function procurou(q, onde) {
  const partes = String(q || '').replace(/\\[bB<>]/g, '').replace(/\\([.\-/"' ])/g, '$1').split(/\\?\|/).map(x => x.trim()).filter(Boolean)
  const limpa = partes.filter(x => !/[\\()[\]{}*+?^$]/.test(x))
  const o = limpa.length ? `“${curto(limpa[0], 32)}”${partes.length > 1 ? ' e outros termos' : ''}` : 'um trecho'
  return [`Procurou ${o} ${onde}`, `Procurando ${o} ${onde}`]
}
const lugar = p => (p && base(p) !== '.' ? `em ${curto(base(p), 32)}` : 'no projeto')

const COMANDOS = [
  [/^((python3?|py)\s+-m\s+)?(pytest|unittest)\b|^(jest|vitest|mocha|phpunit|rspec|ctest|playwright\s+test|ava)\b|^(go|cargo|dotnet|mvn|gradle|gradlew|make|deno|bun|ng)\s+test\b|^(npm|yarn|pnpm|bun)\s+(run\s+)?test|^node\s+--test\b|^node\s+tests?[\\/]/, 3, () => ['Rodou os testes', 'Rodando os testes']],
  [/^git\s+push\b/, 3, () => ['Enviou para o repositório', 'Enviando para o repositório']],
  [/^git\s+commit\b/, 3, () => ['Salvou uma versão no git', 'Salvando uma versão no git']],
  [/^tsc\b|^(mypy|pyright)\b/, 2, () => ['Conferiu os tipos', 'Conferindo os tipos']],
  [/^(eslint|prettier|ruff|black|stylelint|flake8|biome)\b|^(npm|yarn|pnpm|bun)\s+(run\s+)?(lint|format)/, 2, () => ['Conferiu o código', 'Conferindo o código']],
  [/^(npm|yarn|pnpm|bun)\s+(run\s+)?build|^(make|cmake|webpack|rollup)\b|^(cargo|go|dotnet|vite|next|docker|ng|astro|gradle|gradlew)\s+build\b/, 2, () => ['Montou o projeto', 'Montando o projeto']],
  [/^(npm|yarn|pnpm|bun)\s+(i|ci|add|install)\b|^(pip3?|brew|apt|apt-get|gem|composer|cargo)\s+install\b|^(python3?\s+-m\s+)?pip\s+install\b|^uv\s+(sync|add|pip)\b/, 2, () => ['Instalou o que faltava', 'Instalando o que falta']],
  [/^(npm|yarn|pnpm|bun)\s+(run\s+)?(dev|start|serve)\b/, 2, () => ['Ligou o projeto', 'Ligando o projeto']],
  [/^(npm|yarn|pnpm|bun)\s+run\s+([\w:.-]+)/, 2, (s, m) => rodou(`“${curto(m[2], 30)}”`)],
  [/^rm\b/, 2, s => { const n = alvos(s); return n.length === 1 && !/[*$]/.test(n[0]) ? [`Apagou ${curto(base(n[0]), 40)}`, `Apagando ${curto(base(n[0]), 40)}`] : ['Apagou arquivos', 'Apagando arquivos'] }],
  [/^git\s+(status|diff)\b/, 1, () => ['Viu o que mudou', 'Vendo o que mudou']],
  [/^git\s+(log|show|blame)\b/, 1, () => ['Olhou o histórico', 'Olhando o histórico']],
  [/^git\s+(pull|fetch|clone)\b/, 1, () => ['Buscou a versão nova', 'Buscando a versão nova']],
  [/^git\b/, 1, () => ['Organizou o git', 'Organizando o git']],
  [/^(grep|rg|ag|egrep)\b/, 1, (s, m, txt) => procurou((txt[0] !== undefined ? txt[0] : alvos(s)[0]), 'nos arquivos')],
  [/^(find|fd)\b/, 1, () => ['Procurou arquivos', 'Procurando arquivos']],
  [/^(ls|tree|du|stat|wc|df)\b/, 1, () => ['Olhou os arquivos', 'Olhando os arquivos']],
  [/^sed\s+(-\w*\s+)*-\w*i|^perl\s+-\w*i/, 2, s => { const a = arquivo(s); return a ? [`Mudou ${a}`, `Mudando ${a}`] : ['Mudou arquivos', 'Mudando arquivos'] }],
  [/^(?:cat|echo|printf)\b.*(?<![\d&])>>?\s*(?!\/dev\/null|&)(\S+)|^tee\s+(?:-a\s+)?(\S+)/, 1, (s, m) => { const a = curto(base(m[1] || m[2]), 40), n = /[$*{]/.test(a) ? 'um arquivo' : a; return [`Escreveu ${n}`, `Escrevendo ${n}`] }],
  [/^(cat|head|tail|less|more|bat|sed|awk|jq|cut|sort)\b/, 1, s => leu(arquivo(s))],
  [/^mkdir\b/, 1, () => ['Criou uma pasta', 'Criando uma pasta']],
  [/^(cp|rsync|scp)\b/, 1, () => ['Copiou arquivos', 'Copiando arquivos']],
  [/^mv\b/, 1, () => ['Moveu arquivos', 'Movendo arquivos']],
  [/^(curl|wget|http)\b/, 1, (s, m, txt) => { const h = site([s, ...txt].join(' ')); return h ? [`Abriu ${h}`, `Abrindo ${h}`] : ['Abriu um endereço', 'Abrindo um endereço'] }],
  [/^(docker|docker-compose|podman|kubectl)\b/, 1, () => ['Mexeu nos servidores', 'Mexendo nos servidores']],
  [/^ssh\b/, 1, () => ['Rodou algo no servidor', 'Rodando algo no servidor']],
  [/^(kill|pkill|killall)\b/, 1, () => ['Parou um programa', 'Parando um programa']],
  [/^(node|python3?|py|ruby|php|perl|deno|bun|tsx|ts-node|bash|sh|zsh|pwsh|powershell)\b/, 1, s => { const a = /^\S+\s+-[ce]?(\s|$)/.test(s) ? '' : alvos(s)[0] || ''; return rodou(/\.\w+$/.test(a) ? curto(base(a), 40) : 'um pedaço de código') }],
  [/^sleep\b/, 0, () => ['Esperou um pouco', 'Esperando um pouco']],
  [/^(cd|export|set|source|\.|echo|printf|true|false|:|pwd|wait|test|\[|then|else|fi|do|done|if|for|while)(\s|$)|^\w+=/, -1, () => ['Rodou um comando', 'Rodando um comando']],
]
function comando(cmd) {
  const txt = []
  const s = String(cmd || '').slice(0, 4000)
    .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?(\n\s*\2(?=\n|$)|$)/g, ' ')
    .replace(/\\\n/g, ' ').replace(/^\s*#.*$/gm, '')
    .replace(/'([^']*)'|"((?:[^"\\]|\\.)*)"/g, (_, a, b) => `\u0001${txt.push(a !== undefined ? a : b) - 1}\u0001`)
  let melhor
  for (const parte of s.split(/\n|&&|\|\||;|(?<![<>])&(?![>\d])/)) {
    const semPasta = x => x.replace(/^[^\s\u0001=]*[\\/](?=\S)/, '')
    let p = semPasta(semPasta(parte.split('|')[0].trim().replace(/^[({]+\s*/, '')).replace(ANTES, '')).replace(/^git(?:\s+(?:-[Cc]\s+\S+|--\S+))+/, 'git')
    const deles = [...p.matchAll(/\u0001(\d+)\u0001/g)].map(m => txt[m[1]])
    p = p.replace(/\u0001(\d+)\u0001/g, (_, n) => (/^[\w./\\:@~-]+$/.test(txt[n]) ? txt[n] : ' ')).trim()
    if (!p) continue
    let achou
    for (const [r, peso, diz] of COMANDOS) {
      const m = p.match(r)
      if (m) { achou = { peso, diz: diz(p, m, deles) }; break }
    }
    if (!achou) {
      const prog = base(p.split(/\s/)[0])
      achou = /^[A-Za-z][\w.+-]{1,30}$/.test(prog) ? { peso: 1, diz: rodou(prog) } : { peso: -1, diz: ['Rodou um comando', 'Rodando um comando'] }
    }
    if (!melhor || achou.peso > melhor.peso) melhor = achou
  }
  return melhor ? melhor.diz : ['Rodou um comando', 'Rodando um comando']
}

const FIXOS = {
  TodoWrite: ['Atualizou a lista de tarefas', 'Atualizando a lista de tarefas'],
  ToolSearch: ['Procurou uma ferramenta', 'Procurando uma ferramenta'],
  EnterPlanMode: ['Começou a planejar', 'Começando a planejar'],
  ExitPlanMode: ['Mostrou o plano', 'Mostrando o plano'],
  Workflow: ['Montou um time de ajudantes', 'Montando um time de ajudantes'],
  SendMessage: ['Falou com um ajudante', 'Falando com um ajudante'],
}
for (const n of ['TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet']) FIXOS[n] = FIXOS.TodoWrite
for (const n of ['TaskOutput', 'BashOutput', 'AgentOutputTool']) FIXOS[n] = ['Conferiu o que roda ao fundo', 'Conferindo o que roda ao fundo']
for (const n of ['TaskStop', 'KillShell', 'KillBash']) FIXOS[n] = ['Parou o que rodava ao fundo', 'Parando o que roda ao fundo']

const linhasDe = s => (s ? String(s).replace(/\n$/, '').split('\n') : [])
function trocou(de, para) {
  const a = linhasDe(de), b = linhasDe(para)
  let i = 0, f = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  while (f < a.length - i && f < b.length - i && a[a.length - 1 - f] === b[b.length - 1 - f]) f++
  return { mais: b.length - i - f, menos: a.length - i - f }
}

function nomeia(b) {
  const i = b.input && typeof b.input === 'object' ? b.input : {}
  const dito = i.description && maiuscula(curto(i.description, 110))
  switch (b.name) {
    case 'Bash':
    case 'PowerShell': return { diz: dito ? [dito, dito] : comando(i.command), ...(String(i.run_in_background) === 'true' ? { fundo: true } : {}) }
    case 'Read': return { diz: /\.(png|jpe?g|gif|webp|svg)$/i.test(i.file_path || '') ? [`Olhou ${curto(base(i.file_path), 48)}`, `Olhando ${curto(base(i.file_path), 48)}`] : leu(curto(base(i.file_path), 48)) }
    case 'Edit': return { diz: ['Mudou', 'Mudando'], arq: base(i.file_path), ...trocou(i.old_string, i.new_string) }
    case 'Write': return { diz: ['Escreveu', 'Escrevendo'], arq: base(i.file_path) }
    case 'NotebookEdit': return { diz: ['Mudou', 'Mudando'], arq: base(i.notebook_path) }
    case 'Grep': return { diz: procurou(i.pattern, lugar(i.path)) }
    case 'Glob': return { diz: [`Procurou arquivos ${lugar(i.path)}`, `Procurando arquivos ${lugar(i.path)}`] }
    case 'WebSearch': return { diz: [`Pesquisou “${curto(i.query, 70)}”`, `Pesquisando “${curto(i.query, 70)}”`] }
    case 'WebFetch': { const h = site(i.url) || 'uma página'; return { diz: [`Abriu ${h}`, `Abrindo ${h}`] } }
    case 'AskUserQuestion': { const q = curto(((i.questions || [])[0] || {}).question, 90); return { diz: [`Perguntou: ${q}`, `Perguntando: ${q}`] } }
    case 'Agent':
    case 'Task': return { diz: [`Chamou um ajudante: ${dito || 'sem nome'}`, `Ajudante trabalhando: ${dito || 'sem nome'}`] }
    case 'Skill': return { diz: [`Usou a habilidade ${curto(i.skill || i.name, 40)}`, `Usando a habilidade ${curto(i.skill || i.name, 40)}`] }
    default: {
      if (dito) return { diz: [dito, dito] }
      if (FIXOS[b.name]) return { diz: FIXOS[b.name] }
      const n = curto(String(b.name || 'uma ferramenta').replace(/^mcp__/, '').replace(/__/g, ': ').replace(/_/g, ' '), 60)
      return { diz: [`Usou ${n}`, `Usando ${n}`] }
    }
  }
}

const MOTIVOS = [
  [/String to replace not found|not found in file/, 'não achou o trecho'],
  [/command not found|is not recognized as/, 'programa não instalado'],
  [/No space left/, 'disco cheio'],
  [/Permission denied|EACCES|EPERM/, 'sem permissão'],
  [/ECONN|ENOTFOUND|Could not resolve|fetch failed|Connection (refused|timed out)/, 'sem conexão'],
  [/timed? ?out|exit code 124/i, 'passou do tempo'],
  [/SyntaxError|TypeError|ReferenceError|Traceback|error TS\d+/, 'erro no código'],
  [/No such file|does not exist|ENOENT|cannot find the/i, 'arquivo não existe'],
  [/^Exit code (130|137|143|144)\b/, 'foi interrompido'],
]
function motivo(s) {
  const t = s.length > 6000 ? s.slice(0, 3000) + '\n' + s.slice(-3000) : s
  const f = t.match(/\b(\d+) (?:tests? )?fail(?:ed|ures?|ing)\b/i)
  if (f && +f[1]) return +f[1] === 1 ? '1 teste falhou' : `${f[1]} testes falharam`
  return (MOTIVOS.find(([r]) => r.test(t)) || [0, 'deu erro'])[1]
}
function recusa(s, o) {
  if (/^The user doesn't want to take this action/.test(s) || /^\[Request interrupted/.test(s)) return ['voce', 'você parou']
  if (/^The user doesn't want to proceed/.test(s)) return ['voce', 'você não permitiu']
  if (o.toolDenialKind || /^PreToolUse:\S+ hook |^Hook PreToolUse|^Permission (to use|for this)/.test(s)) return ['desvio', 'foi por outro caminho']
  if (/^Cancelled: parallel/.test(s)) return ['desvio', 'não chegou a rodar']
  if (/has not been read yet|has been modified since/.test(s)) return ['desvio', 'foi por outro caminho']
  if (/^File content \(.*exceeds maximum/.test(s)) return ['desvio', 'grande demais, lê por partes']
  return undefined
}

const conta = v => (Number.isFinite(v) ? v : undefined)
function fim(b, texto, o) {
  const r = o.toolUseResult && typeof o.toolUseResult === 'object' ? o.toolUseResult : {}
  const s = texto.replace(/^<tool_use_error>/, '')
  const sai = { t: Date.parse(o.timestamp) || 0 }
  if (b.is_error) {
    const [jeito, diz] = recusa(s, o) || ['erro', motivo(s)]
    return { ...sai, jeito, motivo: diz }
  }
  if (Array.isArray(r.structuredPatch)) {
    const l = r.structuredPatch.flatMap(h => (h && h.lines) || [])
    if (l.length) Object.assign(sai, { mais: l.filter(x => x[0] === '+').length, menos: l.filter(x => x[0] === '-').length })
    else if (r.type === 'create') Object.assign(sai, { mais: linhasDe(r.content).length, menos: 0 })
  }
  if (Array.isArray(r.filenames) || r.numFiles !== undefined) {
    const n = conta(r.numMatches) ?? (r.mode === 'content' ? conta(r.numLines) : undefined)
    sai.achou = n !== undefined ? [n, 'lugar'] : [conta(r.numFiles) ?? (r.filenames || []).length, 'arquivo']
  }
  const vai = r.backgroundTaskId || (r.isAsync || r.status === 'async_launched' ? r.agentId : '') || (s.match(/^Command running in background with ID: (\w+)/) || [])[1]
  if (vai) sai.tarefa = String(vai)
  if (r.agentId) sai.agente = String(r.agentId)
  const da = r.task && typeof r.task === 'object' ? r.task : r
  if (da.task_id && (r.task ? /^(completed|failed|killed|stopped)$/.test(da.status || '') : /stop/i.test(r.message || ''))) sai.acabou = [String(da.task_id), r.task ? da.status : 'stopped']
  return sai
}

const etiqueta = (s, n) => (s.match(new RegExp(`<${n}>([\\s\\S]*?)</${n}>`)) || [])[1]
const recado = txt => ({ tarefa: etiqueta(txt, 'task-id'), uso: etiqueta(txt, 'tool-use-id'), st: etiqueta(txt, 'status') })

const FIM = { completed: 'pronto', failed: 'falhou', killed: 'parou', stopped: 'parou' }
const SUMIU_MS = 10000

function tarefas(l) {
  let m = l.obra
  if (!m || m.de !== l.itens) m = l.obra = { de: l.itens, i: 0, corte: -1, mapa: new Map() }
  const acaba = (p, st, i) => p && !p.st && Object.assign(p, { st, fim: i.t || 0, fn: i.n })
  const deles = id => [...m.mapa.values()].find(p => p.tid === id)
  for (; m.i < l.itens.length; m.i++) {
    const i = l.itens[m.i]
    if (i.k === 'voce' && !i.meio) m.corte = i.n
    else if (i.k === 'passo' && (i.grupo === 'ajudante' || i.fundo)) m.mapa.set(i.id, { uso: i.id, tipo: i.grupo === 'ajudante' ? 'ajudante' : 'comando', nome: i.grupo === 'ajudante' ? i.nome : i.diz[0], det: i.det, t: i.t, n: i.n })
    else if (i.k === 'fundo' && i.st) acaba(m.mapa.get(i.uso) || deles(i.tarefa), FIM[i.st] || 'parou', i)
    else if (i.k === 'res') {
      let p = m.mapa.get(i.id)
      if (!p && i.tarefa) {
        const q = l.itens.findLast(x => x.id === i.id && x.k === 'passo')
        if (q) m.mapa.set(i.id, (p = { uso: i.id, tipo: 'comando', nome: q.diz[0], det: q.det, t: q.t, n: q.n }))
      }
      if (i.acabou) acaba(deles(i.acabou[0]), FIM[i.acabou[1]] || 'parou', i)
      if (!p || p.st) continue
      p.aid = i.agente
      if (i.tarefa) p.tid = i.tarefa
      else if (i.erro && i.jeito !== 'erro') m.mapa.delete(i.id)
      else if (p.tipo === 'comando' && !i.erro) m.mapa.delete(i.id)
      else acaba(p, i.erro ? 'falhou' : 'pronto', i)
    }
  }
  return m
}

function segue(p, f) {
  if (p.tipo !== 'comando' || !f.onde) return false
  const ids = [String(f.id || ''), String(f.id || '').replace(/-[^-]*$/, '')].filter(x => x.length >= 8 && /\d/.test(x))
  return ids.some(x => (p.det || '').includes(x)) || curto(p.nome).toLowerCase() === curto(f.nome).toLowerCase() || (!!f.desde && !!p.t && Math.abs(f.desde - p.t) < 1000)
}

function equipe(c, filhos) {
  const { cancelado } = require('./cancela')
  const xis = f => (f && f.x ? { x: f.x, alvo: f.id } : {})
  const { mapa, corte } = tarefas(c.leitor)
  const agora = Date.now()
  const soltos = new Set(filhos || [])
  const pega = q => { for (const f of soltos) if (q(f)) { soltos.delete(f); return f } }
  const nasceu = (c.reg && c.reg.startedAt) || 0
  const ja = (c.remotos = c.remotos || new Map())
  const sai = []
  const abertas = [...mapa.values()].filter(p => !p.st || p.n > corte || p.fn > corte)
  const par = new Map()
  for (const p of abertas) { const f = pega(f => f.id === p.fid || (f.uso ? f.uso === p.uso : (p.tid || p.aid) && String(f.id).includes(p.tid || p.aid))); if (f) par.set(p, f) }
  for (const p of abertas) if (!par.has(p) && !p.st) { const f = pega(f => segue(p, f) || (p.tipo === 'ajudante' && !f.uso && !f.onde && f.nome === p.nome)); if (f) par.set(p, f) }
  for (const p of abertas) {
    const f = par.get(p)
    if (f) p.fid = f.id
    if (f && f.onde) Object.assign(p, { nome: f.nome, onde: f.onde, tipo2: 'ajudante' })
    const volta = f && p.st && agora - p.fim > 15000
    const vive = !p.st && p.t >= nasceu - 1000 && ['busy', 'waiting', 'fora', p.tid && 'shell'].includes(c.status)
    const st = volta || (!p.st && f) || vive ? 'roda' : p.st || 'parou'
    if (st === 'parou' && !p.st && p.n <= corte) continue
    const ag = p.aid || p.tid
    const foi = st !== 'roda' && (p.onde ? cancelado({ onde: p.onde, id: p.fid }) : !!ag && cancelado({ tipo: 'ajudante', id: 'agent-' + ag }))
    sai.push({ id: p.uso, nome: curto(p.nome, 80), tipo: p.tipo2 || p.tipo, st: foi ? 'cancelado' : st, t: p.t, ...(st === 'roda' ? { faz: f && f.faz, vivo: (f && f.vivo) || 0, ...xis(f) } : p.fim && p.t ? { dur: Math.max(0, p.fim - p.t) } : {}), ...(p.onde ? { onde: p.onde } : {}) })
  }
  for (const f of soltos) {
    const x = ja.get(f.id) || { corte, t: f.desde || 0 }
    ja.set(f.id, Object.assign(x, { visto: agora, f }))
  }
  for (const [id, x] of ja) {
    const foi = cancelado(x.f)
    const roda = !foi && (soltos.has(x.f) || agora - x.visto < SUMIU_MS || !filhos)
    if (!roda && !x.fim) Object.assign(x, { fim: x.visto })
    if (roda) x.fim = 0, x.corte = corte
    if (x.corte !== corte || [...par.values()].some(f => f.id === id)) { ja.delete(id); continue }
    sai.push({ id, nome: curto(x.f.nome, 80), tipo: 'ajudante', st: roda ? 'roda' : foi ? 'cancelado' : 'pronto', t: x.t, ...(roda ? { faz: x.f.faz, vivo: x.f.vivo || 0, ...xis(x.f) } : x.t ?{ dur: x.fim - x.t } : {}), ...(x.f.onde ? { onde: x.f.onde } : {}) })
  }
  return sai
}

function mostra(c, filhos, g) {
  const l = equipe(c, filhos)
  g.ajudantes = l.filter(x => x.st === 'roda' && x.tipo === 'ajudante').length
  const s = JSON.stringify(l)
  if (s === c.equipeDita && c.gasto !== undefined) return
  c.equipeDita = s
  c.posta({ t: 'equipe', equipe: l })
}

module.exports = { nomeia, fim, recado, equipe, mostra, comando }
