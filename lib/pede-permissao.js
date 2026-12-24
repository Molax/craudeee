const fs = require('fs')
const os = require('os')
const path = require('path')
const { converte } = require('./leitor')

const LINHAS = 400
const LETRAS = 20000
const COMPRIDA = 2000
const REPETE_MS = 3000

const le1 = arq => {
  try {
    return fs.readFileSync(arq, 'latin1')
  } catch (e) {
    return e.code === 'ENOENT' || e.code === 'ENOTDIR' ? '' : undefined
  }
}

function soMuda(de, para) {
  const [a, b] = [de, para].map(t => (t ? t.replace(/\n$/, '').split('\n') : []))
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  let f = 0
  while (f < a.length - i && f < b.length - i && a.at(-1 - f) === b.at(-1 - f)) f++
  return [a.slice(i, a.length - f), b.slice(i, b.length - f)]
}

function corta(ls) {
  let n = 0
  const l = ls.slice(0, LINHAS).map(x => (x.length > COMPRIDA ? x.slice(0, COMPRIDA) + ' …' : x)).filter(x => (n += x.length + 1) <= LETRAS)
  return [l, ls.length - l.length]
}

const celula = (txt, id) => {
  try {
    const c = JSON.parse(txt).cells.find((x, n) => (x.id || 'cell-' + n) === id)
    return [].concat(c.source).join('')
  } catch {
    return ''
  }
}

function mudanca(arq, { de = '', para = '', inteiro, cel, nota }) {
  let antes = ''
  let novo = false
  try {
    if (inteiro || cel) antes = fs.statSync(arq).size <= 1 << 20 ? fs.readFileSync(arq, 'utf8') : ''
    else novo = !de && !fs.existsSync(arq)
  } catch (e) {
    novo = !!inteiro && e.code === 'ENOENT'
  }
  const [a, b] = soMuda(inteiro ? antes : cel ? celula(antes, cel) : de, para)
  const [x, faltaX] = corta(a)
  const [y, faltaY] = corta(b)
  return { de: x, para: y, falta: faltaX + faltaY, novo, linhas: !para || para.endsWith('\n…') ? 0 : para.replace(/\n$/, '').split('\n').length, nota }
}

const EDITA = {
  Edit: i => ({ de: i.old_string, para: i.new_string, nota: i.replace_all ? 'em todos os lugares do arquivo' : '' }),
  Write: i => ({ para: i.content, inteiro: true }),
  NotebookEdit: i => ({ para: i.edit_mode === 'delete' ? '' : i.new_source, cel: i.edit_mode === 'insert' ? '' : i.cell_id, nota: i.edit_mode === 'delete' ? 'apaga uma célula' : i.edit_mode === 'insert' ? 'uma célula nova' : '' }),
}
const doArquivo = (arq, d) => ({ ...d, inteiro: !d.de && !/\.ipynb$/i.test(arq) && !d.para.endsWith('\n…') })

const REGRA = {
  Bash: c => (/ \*$/.test(c) ? `rodar comandos que começam com "${c.slice(0, -2)}"` : `rodar "${c}"`),
  Read: c => `ler a pasta ${pasta(c.replace(/\/\*\*$/, '').replace(/^\/\//, '/'))}`,
  WebFetch: c => `abrir ${c.replace(/^domain:/, '')}`,
  WebSearch: () => 'pesquisar na internet',
}
const pasta = p => (p.startsWith(os.homedir() + path.sep) ? '~' + p.slice(os.homedir().length) : p)
const ONDE = { localSettings: 'neste projeto', session: 'nesta conversa' }
const junta = l => [l.slice(0, -1).join(', '), l.at(-1)].filter(Boolean).join(' e ')
const frase = (l, onde) => `"Sempre" deixa o Claude ${junta(l)} sem perguntar, ${onde}.`

function sempre(o) {
  const s = o.permission_suggestions
  if (!Array.isArray(s) || !s.length) return
  if (EDITA[o.tool_name]) {
    const arq = String(o.tool_input.file_path || o.tool_input.notebook_path)
    if (arq.split(/[\\/]/).includes('.claude')) return
    const modo = s.some(g => g.type === 'setMode' && g.mode === 'acceptEdits')
    const pastas = s.filter(g => g.type === 'addDirectories').flatMap(g => g.directories)
    if (s.some(g => g.destination !== 'session' || !['setMode', 'addDirectories'].includes(g.type)) || (!modo && o.permission_mode !== 'acceptEdits')) return
    const onde = [...(modo ? ['do projeto'] : []), ...pastas.map(p => `da pasta ${pasta(p)}`)]
    return { txt: frase([`criar, mudar e apagar arquivos ${junta(onde)}`], ONDE.session), tecla: '\x1b[Z' }
  }
  const [g] = s
  const rs = g.rules || []
  const mcp = o.tool_name.startsWith('mcp__')
  const ferramentas = o.tool_name === 'Bash' ? ['Bash', 'Read'] : [o.tool_name]
  if (s.length > 1 || g.type !== 'addRules' || g.behavior !== 'allow' || !ONDE[g.destination] || !rs.length || rs.length > 3) return
  if (!mcp && !REGRA[o.tool_name]) return
  if (rs.some(r => !ferramentas.includes(r.toolName) || (!mcp && r.toolName !== 'WebSearch' && !r.ruleContent))) return
  if (rs.length === 1 && rs[0].toolName === 'Bash' && !/ \*$/.test(rs[0].ruleContent)) return
  return { txt: frase(rs.map(r => (mcp ? `usar ${nomeMcp(r.toolName)}` : REGRA[r.toolName](r.ruleContent))), ONDE[g.destination]), tecla: '2' }
}

const nomeMcp = n => n.replace(/^mcp__/, '').replace(/__/g, ' · ')

const EMPRESA = ['/etc/claude-code', '/mnt/c/Program Files/ClaudeCode', '/Library/Application Support/ClaudeCode'].flatMap(d => [d + '/managed-settings.json', d + '/managed-settings.d'])
  .concat('/Library/Managed Preferences/com.anthropic.claudecode.plist', `/Library/Managed Preferences/${path.basename(os.homedir())}/com.anthropic.claudecode.plist`)
const TECLAS = { end: ['select:last'], tab: ['confirm:nextField', 'tabs:next'], enter: ['select:accept', 'confirm:yes'], 'shift+tab': ['confirm:cycleMode', 'tabs:previous'], 1: [], 2: [] }
function teclasDele(cfg) {
  const t = le1(path.join(cfg, 'keybindings.json'))
  if (t === '') return false
  try {
    return JSON.parse(t).bindings.filter(b => b.context !== 'Chat').some(b => Object.entries(b.bindings).some(([k, v]) => TECLAS[k.toLowerCase()] && !TECLAS[k.toLowerCase()].includes(v)))
  } catch {
    return true
  }
}
function padrao(cfg) {
  const arqs = [...EMPRESA, path.join(cfg, 'remote-settings.json')].flatMap(a => {
    try {
      return a.endsWith('.d') ? fs.readdirSync(a).map(n => path.join(a, n)) : [a]
    } catch {
      return []
    }
  })
  const presa = arqs.map(le1).some(t => t === undefined || /allowManagedPermissionRulesOnly|policyHelper/.test(t))
  return { regras: !presa, teclas: !teclasDele(cfg) }
}

const DE_OUTRO = ['AskUserQuestion', 'ExitPlanMode']
const CARTAO = ['comando', 'leitura', 'edição', 'busca', 'pesquisa']

function ficha(c, chave, faz) {
  if (!c.ficha || c.ficha.chave !== chave) c.ficha = { chave, p: { tipo: 'permissao', ...faz() } }
  return c.ficha.p
}

function doGancho(c, pend) {
  try {
    const arq = c.arqPerg.replace(/\.json$/, '-p.json')
    if (fs.statSync(arq).mtimeMs < c.esperaDesde - 5000) return undefined
    const tudo = fs.readFileSync(arq)
    c.vistoPerm = tudo.length
    const novas = tudo.subarray(c.lidoPerm || 0).toString().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(o => o.session_id === c.sid && !DE_OUTRO.includes(o.tool_name))
    if (!novas.length) return undefined
    const o = novas.at(-1)
    const v = converte({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'pedido-' + tudo.length, name: o.tool_name, input: o.tool_input }] } })[0]
    const igual = pend.length === 1 && pend[0].grupo === v.grupo && pend[0].det === v.det && pend[0].nome === v.nome
    const mcp = o.tool_name.startsWith('mcp__')
    if ((!igual && novas.length > 1) || (!CARTAO.includes(v.grupo) && !mcp)) return Date.now() - c.esperaDesde > 2000 ? { tipo: 'terminal' } : null
    return ficha(c, v.id, () => {
      const edita = EDITA[o.tool_name]
      const certo = !o.agent_id && ['default', 'acceptEdits'].includes(o.permission_mode) && padrao(c.cfg)
      const s = certo && certo.regras && certo.teclas ? sempre(o) : undefined
      return {
        id: v.id, grupo: v.grupo, nome: mcp ? nomeMcp(o.tool_name) : v.nome, det: v.det, dif: edita && mudanca(v.det, edita(o.tool_input)),
        sempre: s && s.txt, tecla: s && s.tecla,
        motivo: !!(certo && certo.teclas && c.v && o.tool_name !== 'WebFetch'),
      }
    })
  } catch {
    return undefined
  }
}

function le(c, pend) {
  if (c.reg.waitingFor !== 'permission prompt') return undefined
  const d = doGancho(c, pend)
  if (d !== undefined) return d
  if (repete(c)) return c.clicou.p
  const v = pend[0]
  if (pend.length === 1 && CARTAO.includes(v.grupo)) return ficha(c, v.id, () => ({ id: v.id, grupo: v.grupo, nome: v.nome, det: v.det, dif: v.dif && mudanca(v.det, doArquivo(v.det, v.dif)) }))
}

const repete = c => c.clicou && c.clicou.desde === c.esperaDesde && Date.now() - c.clicou.t < REPETE_MS

function responde(c, p, m) {
  if (repete(c) && c.clicou.p.id === p.id) return m.txt && c.posta({ t: 'volta', txt: m.txt })
  const txt = p.motivo && m.txt ? String(m.txt).replace(/\r\n?/g, '\n').replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ' ').trim() : ''
  const tecla = m.op === 'nao' ? (txt ? `\x1b[F\t\x1b[200~${txt}\x1b[201~\r` : '\x1b') : m.op === 'sempre' ? p.tecla : m.op === 'sim' ? '1' : undefined
  if (!tecla) return
  c.lidoPerm = c.vistoPerm
  c.clicou = { p, t: Date.now(), desde: c.esperaDesde }
  c.term.sendText(tecla, false)
}

module.exports = { le, responde }
