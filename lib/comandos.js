const fs = require('fs')
const path = require('path')
const arquivos = require('./arquivos')
const { dentro, json, jsonFixo, login } = require('./contas')
const { raiz } = require('./confianca')
const { FOLGA, devolve, frase, real, salvos } = require('./contexto')
const edicao = require('./edicao')
const { comando } = require('./fila')
const { Medidor } = require('./medidor')
const { modelos, nomeDe } = require('./modelos')
const retoma = require('./retoma')

const WIN = process.platform === 'win32'
const EMPRESA = { win32: 'C:\\Program Files\\ClaudeCode', darwin: '/Library/Application Support/ClaudeCode' }[process.platform] || '/etc/claude-code'

const T = { terminal: true }
const P = { pacote: true }
const DO_CLAUDE = [
  ['compact', 'Resume a conversa e libera espaço'], ['autocompact', 'Escolhe com quanto a conversa é resumida. Ex.: 500k'],
  ['clear', 'Começa do zero e limpa a memória desta conversa'], ['remote-control', 'Continua esta conversa no celular'], ['model', 'Troca o modelo só desta conversa'], ['effort', 'Quanto ele pensa antes de responder, só nesta conversa'],
  ['resume', 'Abre uma conversa de antes'], ['plan', 'Planeja antes de mexer. Escreva a tarefa depois'], ['branch', 'Copia a conversa e segue na cópia'], ['export', 'Salva a conversa em um arquivo. Escreva o nome depois'], ['recap', 'Conta em uma linha onde a conversa parou'],
  ['context', 'Mostra o que ocupa espaço na conversa'], ['rename', 'Dá nome à conversa. Escreva o nome depois'],
  ['code-review', 'Procura erros no que mudou no projeto', P], ['security-review', 'Procura falhas de segurança no que mudou'], ['simplify', 'Deixa mais simples o código que mudou', P],
  ['verify', 'Abre o projeto e confere se a mudança funciona', P], ['init', 'Escreve um guia do projeto para o Claude seguir'],
  ['deep-research', 'Pesquisa a fundo na internet. Escreva a pergunta depois', P], ['goal', 'Só para quando chegar lá. Escreva o objetivo depois. Para desistir: /goal clear'],
  ['loop', 'Repete um pedido de tempos em tempos', P], ['doctor', 'Confere se o Claude está bem instalado', P],
  ['rewind', 'Volta a conversa ou os arquivos a um ponto anterior', T], ['diff', 'Mostra o que mudou nos arquivos', T], ['usage', 'Mostra quanto do limite você já usou'],
  ['btw', 'Pergunta rápida, que não entra na conversa', T], ['tasks', 'Mostra o que roda ao fundo', T], ['status', 'Mostra a versão, a conta e o modelo', T], ['add-dir', 'Deixa ele mexer em outra pasta. Escreva o caminho depois', T],
  ['memory', 'Mostra o que o Claude guarda sobre você e o projeto', T], ['permissions', 'Escolhe o que ele faz sem perguntar', T], ['mcp', 'Conectores: liga o Claude a outros programas'],
  ['plugin', 'Instala comandos e habilidades prontos', T], ['config', 'Abre os ajustes do Claude', T],
].map(([nome, sobre, mais]) => ({ nome, sobre, ...mais }))

const TELAS = new Set([...DO_CLAUDE.filter(x => x.terminal).map(x => x.nome), ...'usage help stats hooks skills workflows release-notes changelog powerup letter theme sandbox chrome remote-env privacy-settings feedback bug share rate-limit-options passes mobile ios android access artifacts skill-doctor cd fast advisor model effort resume export goal autocompact mcp'.split(' ')])
const SO_SEM_NADA = /^(export|goal|autocompact)$/
const SIMPLES = new Set('agents list-agents peers output-style stickers copy subtask reload-skills reload-plugins radio insights team-onboarding debug batch review run update-config claude-api dataviz design design-sync slides motion whiteboard schedule routines statusline proactive checkup ship steward'.split(' '))
const OUTROS = 'artifact-capabilities artifact-diagramming auto-mode-setup autofix-pr big-bets buddy claude-approvals claude-in-chrome desktop app eval-builder fewer-permission-prompts heapdump import install-github-app install-slack-app run-skill-generator setup-bedrock setup-vertex stop teleport tp ultrareview upgrade usage-credits extra-usage web-setup workflow-authoring plugin-authoring login'.split(' ')

const APELIDOS = Object.entries({
  clear: 'reset new limpar limpa zerar', compact: 'compactar resumir resumo', resume: 'continue continuar retomar conversas historico', 'remote-control': 'rc remote remotecontrole controleremoto celular telefone fone',
  model: 'modelo modelos', effort: 'esforco', usage: 'cost uso limite limites gasto gastos custo', context: 'contexto', rename: 'renomear nome', rewind: 'checkpoint undo voltar desfazer', permissions: 'allowedtools permissoes', memory: 'memoria',
  config: 'settings ajustes configuracao configuracoes', help: 'ajuda', exit: 'quit sair fechar', login: 'entrar', logout: 'deslogar', plan: 'plano planejar', copy: 'copiar', export: 'exportar', branch: 'copia', tasks: 'bashes tarefas', goal: 'objetivo meta', background: 'bg', voice: 'voz falar ditar microfone', mcp: 'conector conectores',
}).flatMap(([nome, l]) => l.split(' ').map(a => [a, nome]))

const NAO = {
  focus: ['Esse comando só muda o jeito do terminal. Aqui não muda nada.'], fork: ['Aqui não dá para mandar uma cópia para o fundo. O /branch copia a conversa e segue na cópia.', 'branch'],
  background: ['Aqui não precisa: feche a aba com ele trabalhando e a conversa continua.'], logout: ['Sair da conta não é por aqui. Para trocar o login, use a chave no painel.'], ide: ['Esse comando liga o terminal a um editor. Aqui não faz falta.'],
}
for (const n of ['tui', 'color', 'terminal-setup', 'keybindings']) NAO[n] = NAO.focus

function cabeca(txt) {
  const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(txt)
  const o = {}
  let k
  for (const l of m ? m[1].split(/\r?\n/) : []) {
    const [, nome, v = ''] = /^([\w-]+):(?:\s+(.*))?$/.exec(l) || []
    if (nome) o[(k = nome)] = /^[|>][+-]?\d?\s*$/.test(v) ? '' : v
    else if (k && /^\s/.test(l)) o[k] += ' ' + l.trim()
  }
  for (const x in o) o[x] = o[x].trim().replace(/^(["'])([\s\S]*)\1$/, '$2').replace(/\\"/g, '"').replace(/\s+/g, ' ')
  o.description = o.description || (txt.slice(m ? m[0].length : 0).split('\n').find(l => l.trim()) || '').replace(/^[\s#]+/, '').trim()
  return o
}

const lidas = new Map()
function ficha(arq) {
  const s = fs.statSync(arq)
  const quando = s.mtimeMs + '|' + s.size
  const ja = lidas.get(arq)
  if (ja && ja.quando === quando) return ja.o
  try {
    const o = JSON.parse(JSON.stringify(cabeca(fs.readFileSync(arq, 'utf8'))))
    lidas.set(arq, { quando, o })
    return o
  } catch {
    return {}
  }
}

const AUSENTE = ['ENOENT', 'ENOTDIR']
const tenta = (f, senao) => {
  try {
    return f()
  } catch (e) {
    if (AUSENTE.includes(e.code)) return senao
    throw e
  }
}

const habilidades = pasta => tenta(() => fs.readdirSync(pasta), []).filter(n => !/^(synced|anthropic-skills(:.*)?)$/i.test(n)).flatMap(n => tenta(() => [{ dir: n, ...ficha(path.join(pasta, n, 'SKILL.md')) }], []))
const comandos = (pasta, antes = '', fundo = 4) => tenta(() => fs.readdirSync(pasta), []).flatMap(n => (/\.md$/i.test(n) ? tenta(() => [{ ...ficha(path.join(pasta, n)), dir: antes + n.slice(0, -3), name: '' }], []) : fundo ? comandos(path.join(pasta, n), antes + n + ':', fundo - 1) : []))

function pastasDoProjeto(cwd) {
  const l = []
  for (let d = cwd; ; d = path.dirname(d)) {
    l.push(d)
    if (fs.existsSync(path.join(d, '.git'))) break
    if (path.dirname(d) === d) return [path.join(cwd, '.claude')]
  }
  if (!fs.existsSync(path.join(l.at(-1), '.claude', 'skills'))) l.push(raiz(cwd).dir)
  return [...new Set(l)].map(d => path.join(d, '.claude'))
}

const acima = (cfg, cwd) => [path.join(cwd, '.claude', 'settings.json'), path.join(cwd, '.claude', 'settings.local.json'), path.join(EMPRESA, 'managed-settings.json')].filter(f => path.dirname(f) !== path.resolve(cfg)).map(f => jsonFixo(f) || {})
const tamanhoFixo = (cfg, cwd) => acima(cfg, cwd).some(s => s.autoCompactWindow || Object.values(s.modelSettings || {}).some(m => m && m.autoCompactWindow))
function ajustes(cfg, cwd) {
  const l = [jsonFixo(path.join(cfg, 'settings.json')) || {}, ...acima(cfg, cwd)]
  const junta = k => Object.assign({}, ...l.map(s => s[k]))
  return { extras: junta('enabledPlugins'), some: junta('skillOverrides'), semPacote: l.some(s => s.disableBundledSkills === true) }
}

function meus(cfg, cwd) {
  const { extras, some } = ajustes(cfg, cwd)
  const tem = new Set()
  const lista = []
  let erro = false
  const tudo = f => {
    try {
      return f()
    } catch {
      erro = true
      return []
    }
  }
  const poe = (l, de, prefixo = '') => {
    for (const o of l) {
      if (tem.has(prefixo + o.dir)) continue
      tem.add(prefixo + o.dir)
      if (/^(false|no|off|0)\b/i.test(o['user-invocable'] || '') || (de < 2 && [some[o.dir], some[o.name]].includes('off'))) continue
      const dito = (o.name || '').startsWith(prefixo) ? o.name || '' : prefixo + o.name
      const nome = o.name && /^[^\s<>/\\]+$/.test(o.name) && !tem.has(dito) ? dito : prefixo + o.dir
      tem.add(nome)
      lista.push({ nome, sobre: (o.description || '').slice(0, 300), pede: (o['argument-hint'] || '').slice(0, 60), de })
    }
  }
  const lugares = [[path.join(EMPRESA, '.claude'), 0], [cfg, 0], ...pastasDoProjeto(cwd).map(d => [d, 1])]
  for (const [d, de] of lugares) poe(tudo(() => habilidades(path.join(d, 'skills'))), de)
  for (const [d, de] of lugares) poe(tudo(() => comandos(path.join(d, 'commands'))), de)
  for (const [id, onde] of Object.entries((json(path.join(cfg, 'plugins', 'installed_plugins.json')) || {}).plugins || {})) {
    const v = extras[id] === true && [].concat(onde).find(x => x && x.installPath && (!x.projectPath || cwd.startsWith(x.projectPath)))
    if (!v) continue
    const m = json(path.join(v.installPath, '.claude-plugin', 'plugin.json')) || {}
    const lista1 = k => [].concat(m[k] || []).filter(x => typeof x === 'string').map(x => path.join(v.installPath, x))
    const nome = m.name || id.split('@')[0]
    const hs = tudo(() => [path.join(v.installPath, 'skills'), ...lista1('skills')].flatMap(habilidades))
    poe(hs.length ? hs : tudo(() => tenta(() => [{ dir: nome, ...ficha(path.join(v.installPath, 'SKILL.md')) }], [])), 2, nome + ':')
    poe(tudo(() => (m.commands ? lista1('commands') : [path.join(v.installPath, 'commands')]).flatMap(d => (/\.md$/i.test(d) ? tenta(() => [{ ...ficha(d), dir: path.basename(d).slice(0, -3), name: '' }], []) : comandos(d)))), 2, nome + ':')
  }
  const da = path.join(cfg, 'skills', 'synced')
  const eu = login(cfg).id + '_'
  for (const o of tudo(() => tenta(() => fs.readdirSync(da), []).filter(n => n.startsWith(eu)).flatMap(n => habilidades(path.join(da, n))))) if (some[o.dir] !== 'off') poe([{ ...o, name: '' }], 2, tem.has(o.dir) ? 'anthropic-skills:' : '')
  return { lista: lista.sort((a, b) => a.de - b.de), erro }
}

const CAUDA = 1 << 20
function cauda(cfg) {
  return tenta(() => {
    const fd = fs.openSync(path.join(cfg, 'history.jsonl'), 'r')
    try {
      const total = fs.fstatSync(fd).size
      const b = Buffer.alloc(Math.min(total, CAUDA))
      fs.readSync(fd, b, 0, b.length, total - b.length)
      return b.toString('utf8').split('\n').slice(total > b.length ? 1 : 0).flatMap(l => {
        try {
          const o = JSON.parse(l)
          return o && typeof o.display === 'string' ? [o] : []
        } catch {
          return []
        }
      })
    } finally {
      fs.closeSync(fd)
    }
  }, [])
}

function inteira(o, cfg) {
  let falta = false
  const txt = o.display.replace(/\[Pasted text #(\d+)[^\]]*\]/g, (m, n) => {
    const p = (o.pastedContents || {})[n] || {}
    if (typeof p.content === 'string') return p.content
    try {
      return fs.readFileSync(path.join(cfg, 'paste-cache', path.basename(String(p.contentHash)) + '.txt'), 'utf8')
    } catch {
      falta = true
      return m
    }
  })
  return falta ? '' : txt.trim()
}

const NOSSOS = /^\/(effort|model|remote-control|clear|compact|exit|quit)\b/
const MAX = 100
const mesma = (a, b) => (WIN ? String(a).toLowerCase() === b.toLowerCase() : a === b)
function historia(cfg, cwd, sid) {
  let l = []
  let erro = false
  try {
    l = cauda(cfg).filter(o => mesma(o.project, cwd) && !NOSSOS.test(o.display)).slice(-3 * MAX).map(o => ({ o, daqui: o.sessionId === sid }))
  } catch {
    erro = true
  }
  l.sort((a, b) => b.daqui - a.daqui || b.o.timestamp - a.o.timestamp)
  const vistas = new Set()
  const lista = []
  for (const { o, daqui } of l) {
    const txt = inteira(o, cfg)
    if (!txt || vistas.has(txt)) continue
    vistas.add(txt)
    lista.push({ txt, daqui })
    if (lista.length >= MAX) break
  }
  return { lista, erro }
}

function todos(cfg, cwd) {
  const { lista, erro } = meus(cfg, cwd)
  const { some, semPacote } = ajustes(cfg, cwd)
  const uso = new Map()
  try {
    for (const o of cauda(cfg)) if (o.display.startsWith('/')) uso.set(o.display.slice(1).split(/\s/)[0], o.timestamp)
  } catch {
    uso.clear()
  }
  const dele = DO_CLAUDE.filter(x => !lista.some(y => y.nome === x.nome) && some[x.nome] !== 'off' && !(x.pacote && semPacote))
  return { lista: [...lista.map(x => ({ ...x, meu: true })), ...dele.map(x => ({ ...x, apelidos: APELIDOS.filter(a => a[1] === x.nome).map(a => a[0]) }))].map(x => ({ ...x, uso: uso.get(x.nome) || 0 })), erro }
}

const arroba = p => (/[^\p{L}\p{N}._/\\@+-]/u.test(p) ? `@"${p}"` : '@' + p) + ' '

const espera = ms => new Promise(r => setTimeout(r, ms))
async function procura(c, vscode, q) {
  const vez = (c.vezBusca = (c.vezBusca || 0) + 1)
  if (c.corre) c.corre.para()
  if (q) await espera(120)
  if (vez !== c.vezBusca) return undefined
  const exe = arquivos.rg(vscode.env.appRoot)
  c.corre = exe && arquivos.procura(exe, c.cwd, q)
  const nomes = await (c.corre ? c.corre.fim : vscode.workspace.findFiles(new vscode.RelativePattern(c.cwd, arquivos.padrao(q)), `**/{${arquivos.FORA}}/**`, 200).then(l => arquivos.ordena(l.map(u => path.relative(c.cwd, u.fsPath)), q)))
  if (vez !== c.vezBusca) return undefined
  const abas = q ? [] : vscode.window.tabGroups.all.flatMap(g => g.tabs).map(t => t.input && t.input.uri && t.input.uri.fsPath).filter(a => a && dentro(a, c.cwd)).map(a => path.relative(c.cwd, a))
  return { lista: [...new Set([...abas, ...nomes])].slice(0, 50).map(a => ({ nome: path.basename(a), pasta: path.dirname(a).replace(/^\.$/, ''), poe: arroba(a) })), erro: !!(c.corre && c.corre.falhou()) }
}

async function responde(c, m, vscode) {
  if (m.de === 'retoma') return retoma.responde(c, m, vscode)
  let r
  try {
    r = m.de === '/' ? todos(c.cfg, c.cwd) : m.de === '^' ? historia(c.cfg, c.cwd, c.sid) : await procura(c, vscode, String(m.q || ''))
  } catch (e) {
    console.error('craude', e)
    r = { lista: [], erro: true }
  }
  if (r) c.posta({ t: 'digita', de: m.de, n: m.n, ...r })
}

const nomeDo = txt => txt.slice(1).split(/\s/)[0]
const meu = (txt, cfg, cwd) => meus(cfg, cwd).lista.some(x => x.nome.normalize() === nomeDo(txt).normalize())
const temTela = txt => TELAS.has(nomeDo(txt)) && !(SO_SEM_NADA.test(nomeDo(txt)) && /\s\S/.test(txt))

const soTerminal = (txt, cfg, cwd) => temTela(txt) && !meu(txt, cfg, cwd)

function abreTela(txt, cfg, cwd) {
  if (!comando(txt)) return false
  const nome = nomeDo(txt)
  return (temTela(txt) || !(DO_CLAUDE.some(x => x.nome === nome) || SIMPLES.has(nome))) && !meu(txt, cfg, cwd)
}

const cru = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-_]/g, '')
function longe(a, b) {
  let l = [...b, ''].map((_, j) => j)
  for (let i = 1; i <= a.length; i++) l = l.reduce((n, _, j) => (n.push(j ? Math.min(n[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])) : i), n), [])
  return l[b.length]
}

function entende(txt, cfg, cwd) {
  const dito = nomeDo(txt), k = cru(dito)
  const { lista, erro } = meus(cfg, cwd)
  if (lista.some(x => x.nome.normalize() === dito.normalize()) || /[:.]|__/.test(dito)) return {}
  const deles = [...new Set([...DO_CLAUDE.map(x => x.nome), ...TELAS, ...SIMPLES, ...OUTROS, ...Object.keys(NAO), ...Object.keys(FAZ)])]
  const certo = deles.includes(dito) ? [0, dito] : [...APELIDOS, ...deles.map(n => [cru(n), n])].find(x => x[0] === k)
  if (certo) return { nome: certo[1] }
  if (erro) return {}
  const [d, perto] = [...APELIDOS, ...deles.map(n => [cru(n), n]), ...lista.map(x => [cru(x.nome), x.nome])].map(([a, n]) => [longe(k, a), n]).sort((a, b) => a[0] - b[0])[0]
  return { perto: d <= (k.length < 5 ? 1 : 2) ? perto : '' }
}

const NIVEL = [['low', 'Baixo'], ['medium', 'Médio'], ['high', 'Alto'], ['xhigh', 'Muito alto'], ['max', 'Máximo']]
const depois = c => (c.status === 'busy' ? ' Vale quando ele terminar.' : '')
const FAZ = {
  clear(c) {
    if (!c.trabalha() && !c.aCaminho()) return
    return c.diz('O Claude está trabalhando. Limpar agora para o pedido em andamento, e o que não terminou se perde.', [{ nome: 'Parar e limpar', limpa: true }, { nome: 'Limpar quando ele terminar', txt: '/clear' }, { nome: 'Cancelar' }])
  },
  'remote-control': c => (c.celular().catch(e => c.diz('Não consegui ligar no celular: ' + e.message)), true),
  model(c, v) {
    const { atuais, outros } = modelos(c.cfg)
    const q = cru(v).replace(/\s/g, '')
    const m = q && ([...atuais, ...outros].find(m => [cru(m.id), cru(m.nome).replace(/\s/g, '')].includes(q)) || atuais.find(m => cru(m.nome).startsWith(q)))
    if (!m) return c.posta({ t: 'menu', id: 'modelo' }), true
    c.troca({ modelo: m.id })
    return c.diz(`${m.nome} só nesta conversa.${depois(c)}`)
  },
  effort(c, v) {
    const [q, liga] = v.toLowerCase().split(/\s+/)
    if (q === 'ultracode') return c.troca({ ultra: liga === 'off' ? 'off' : 'on' }), c.diz(`Ultracode ${liga === 'off' ? 'desligado' : 'ligado'} só nesta conversa.${depois(c)}`)
    const n = NIVEL.find(([id, nome]) => q && (id === q || cru(nome) === cru(v)))
    if (!n) return c.diz('Quanto ele pensa antes de responder, só nesta conversa:', NIVEL.map(([id, nome]) => ({ nome, txt: '/effort ' + id })))
    c.troca({ esforco: n[0] })
    return c.diz(`Esforço ${n[1].toLowerCase()} só nesta conversa.${depois(c)}`)
  },
  rename: (c, v) => void (v && c.trabalha() && c.ate(() => (c.passo(), c.reg && c.reg.name === v), 6000).then(sim => sim && c.diz(`A conversa agora se chama ${v}`))),
  autocompact: (c, v) => (v ? undefined : (c.posta({ t: 'menu', id: 'contexto' }), true)),
  resume: (c, v) => (c.posta({ t: 'retoma', abre: v }), true),
  mcp(c, v, vscode) {
    if (v) return
    Promise.resolve(vscode.commands.executeCommand('craude.conectores', c.cfg, c.cwd)).catch(() => {})
    return c.diz('Os conectores estão no painel.')
  },
  usage(c, v, vscode, conta) {
    const { nome, limite, cinco } = conta || {}
    if (!limite) return
    return c.diz(`A conta ${nome} usou ${Math.round(limite.pct)}% da semana${cinco ? ` e ${Math.round(cinco.pct)}% das 5 horas` : ''}.`, [{ nome: 'Ver detalhes no terminal', txt: '/usage' }])
  },
  voice: (c, v, vscode) => (c.fala() ? (c.posta({ t: 'voz' }), true) : c.diz(process.platform === 'darwin' ? 'No Mac quem escuta é o sistema: clique na caixa, aperte fn duas vezes e fale.' : `Aqui dentro do ${edicao.editor(vscode)} o microfone só funciona no Windows.`)),
  exit: c => (c.panel.dispose(), true),
  login: (c, v, vscode) => (vscode.commands.executeCommand('craude.entrar', c.cfg), true),
}

function aqui(c, txt, vscode, conta) {
  if (!comando(txt)) return txt
  const { nome, perto } = entende(txt, c.cfg, c.cwd)
  const resto = txt.slice(1 + nomeDo(txt).length).trim()
  if (perto !== undefined) return void c.diz(`O Claude não tem o comando /${nomeDo(txt)}.`, [...(perto ? [{ nome: `Usar /${perto}`, txt: `/${perto} ${resto}`.trim(), passa: true }] : []), { nome: 'Mandar assim mesmo', txt }])
  if (NAO[nome]) return void c.diz(NAO[nome][0], NAO[nome][1] ? [{ nome: `Usar /${NAO[nome][1]}`, txt: '/' + NAO[nome][1] }] : [])
  if (nome && Object.hasOwn(FAZ, nome) && FAZ[nome](c, resto, vscode, conta)) return undefined
  return nome ? `/${nome} ${resto}`.trim() : txt
}

async function janela(c, m, n) {
  const { modelo } = c.ajuste()
  const onde = () => {
    const s = (jsonFixo(path.join(c.cfg, 'settings.json')) || {}).modelSettings || {}
    return m.ocupado && Object.keys(s).find(id => s[id].autoCompactWindow === n && (id === modelo || !/\d/.test(modelo)))
  }
  await c.ate(() => (c.passo(), onde() || !c.fila.minhas.includes(m)), 4000)
  if (!c.fila.minhas.includes(m)) return
  c.fila.tira(m)
  const id = onde()
  if (id) {
    const vale = Medidor.prototype.teto(c.cfg, { modelo: id, ctx: 0, maior: c.leitor.ctx }, c.v) + FOLGA
    c.limita(n === 'auto' ? n : vale)
    c.leitor.recado = frase(vale, nomeDe(id), n === 'auto')
  } else c.leitor.recado = 'Não deu para confirmar o tamanho novo. Mande /autocompact para ver no terminal.'
  c.passo()
}

const ESPERA = { pega: 4000, deNovo: 3000, desiste: 15000, esquece: 600000 }
async function tamanhoNaHora(c, n, todas) {
  if (c.quer.contexto !== n || c.naFrente() || c.pedindo()) return
  if ([...todas].some(o => o !== c && o.tamanhoDeve && Date.now() - o.tamanhoDeve.t < ESPERA.desiste && real(o.cfg) === real(c.cfg))) return
  const pus = n + FOLGA, foi = () => (c.tamanhoDeve && cobra(c), !c.tamanhoDeve || c.tamanhoDeve.vale)
  const dantes = c.tamanhoDeve, antes = dantes ? dantes.antes : salvos(c.cfg)
  c.tamanhoDeve = { pus, antes, t: Date.now() }
  if (!(await c.escreve('/autocompact 0' + pus))) return void (c.tamanhoDeve = dantes)
  if ((await c.ate(foi, ESPERA.pega)) || c.pedindo() || c.naFrente() || !c.term) return
  c.term.sendText('\r', false)
  await c.ate(foi, ESPERA.deNovo)
}

function cobra(c) {
  const d = c.tamanhoDeve, agora = salvos(c.cfg), idade = Date.now() - d.t
  const id = Object.keys(agora).find(k => agora[k] === d.pus && d.antes[k] !== d.pus)
  if (!d.vale && (id || d.antes[c.ajuste().modelo] === d.pus)) (d.vale = true), c.valeu(d.pus - FOLGA)
  let voltou = !id
  try {
    if (id) voltou = devolve(c.cfg, id, d.antes[id], d.pus)
  } catch (e) {
    console.error('craude', e.code || e.name)
  }
  if ((d.vale && voltou) || idade > ESPERA.esquece) c.tamanhoDeve = undefined
  else if (!d.vale && idade > ESPERA.desiste) d.nao = true
}

module.exports = { ESPERA, abreTela, aqui, arroba, cabeca, cauda, cobra, entende, historia, janela, meu, meus, responde, soTerminal, tamanhoFixo, tamanhoNaHora, todos }
