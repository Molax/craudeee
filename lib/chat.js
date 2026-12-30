const vscode = require('vscode')
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const cp = require('child_process')
const { acharVistas, arquivo, campo, ESFORCOS, Leitor, mesmo, pai, registro, vivo, vivoDe, vivosDe, temClaude } = require('./leitor')
const { fundo } = require('./fundo')
const olho = require('./olho')
const { comando, Fila, shell } = require('./fila')
const { arqLeitura, barreira, linha } = require('./limite')
const { pagina, doPasso } = require('./pagina')
const arquivos = require('./arquivos')
const comandos = require('./comandos')
const { FOLGA, RUIM, nosso, tamanho } = require('./contexto')
const PEDE = { permissao: require('./pede-permissao'), pergunta: require('./pede-pergunta'), plano: require('./pede-plano') }
const { modelos, nomeDe, padrao } = require('./modelos')
const { ATUAL, antiga, esquece: esqueceVersao, versao } = require('./versao')
const trava = require('./trava')

const { BASE, contas: lerContas, login } = require('./contas')
const { confianca, estreia } = require('./confianca')
const edicao = require('./edicao')
const { selo, acaoDe } = require('./acoes')
const economia = require('./economia')
const custo = require('./custo')
const segura = require('./segura')
const voltar = require('./voltar')
const obra = require('./obra')
const projeto = require('./pastas')
const repo = require('./repo')
const CANCELA = require('./cancela')
const ajudas = require('./ajudas')
const { serve } = require('./quem')
const { ps1 } = require('./aviso')

const IMAGENS = path.join(os.homedir(), '.cache', 'craude', 'imagens')
const VISIVEL_MS = 700
const ESCONDIDO_MS = 3000
const CALMO_MS = 3000
const JUNTA_MS = 60
const ABRE_MS = 45000
const SEM_ECO_MS = 12000
const PRAZO = { olha: [2500, 3500, 5000], fim: 40000, para: 10000, outra: 5000, sai: 250 }
const SAI = 24
const ESTREIA_MS = 2000
const SEM_REGISTRO_MS = 8000
const CURTO = 167000
const VIVO_MS = 3000
const VOLTA_MS = 15000
const PARADAS_MS = 5000
const SEM_LER_MS = 4000
const VELHA_MS = 3600000
const GRANDE = 80000
const SOZINHO_MS = 86400000
const SEGUE = 'Continue de onde parou.'
const CORTOU = '\n\n(O pedido anterior parou no meio.)'
const SUMIU = 'O Claude não respondeu. O texto voltou para a caixa.'
const AINDA = /Aperte Parar de novo|ainda não parou/
const SEM_MENU = /^\/(clear|compact)\b/
const roupa = (c, g) => [{ cor: c.cor, letra: c.letra }, { ctx: g.ctx, teto: g.teto, daltonico: g.daltonico }]
const ESTADOS = ['idle', 'busy', 'shell', 'waiting']

const pergunta = t => t.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '').split('\n').some(l => !/^\s*#/.test(l) && /\?[\s*_)"”]*$/.test(l))
const espera = ms => new Promise(r => setTimeout(r, ms))
const apaga = ts => ts.join('\n').split('\n').reduce((n, l) => n + 2 + Math.ceil(l.length / 40), 2)
const LINHA = 400
const abertas = new Set()
let ctx, acha, consumo
let mudou = () => {}

let orfaos = []
let recolhendo
let ativou = 0
let emOutra = () => new Set()
const soltas = new Set()
const esperam = new Map()
const vindo = new Map()
const persiste = () => vscode.workspace.getConfiguration('terminal.integrated').get('enablePersistentSessions') !== false
const digitam = () => ['ms-python.python', 'ms-python.vscode-python-envs'].some(id => vscode.extensions && vscode.extensions.getExtension(id))
const filhos = () => (ctx.workspaceState && ctx.workspaceState.get('filhos')) || []
const lembra = ({ fica, vez, ...f }) => ctx.workspaceState && ctx.workspaceState.update('filhos', [...filhos().filter(x => vivo(x.pid) && x.pid !== f.pid), f])
const notaDe = f => filhos().find(x => x.pid === f.pid) || f
const daJanela = pid => [...orfaos, ...filhos()].find(f => f.pid === pid && (doFilho(f) || comeca(f)))
const doFilho = f => (vivo(f.pid) ? [registro(f.cfg, f.pid)].find(r => r && mesmo(r)) || vivoDe(f.cfg, f.sid) : undefined)
const LINUX = process.platform === 'linux'
const linhaDe = pid => (LINUX ? fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8') : cp.execFileSync('ps', ['-ww', '-o', 'args=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
function comeca(f) {
  if (!vivo(f.pid) || doFilho(f)) return false
  try {
    return WIN || linhaDe(f.pid).includes(f.sid)
  } catch {
    return false
  }
}
const mudadas = () => (ctx.globalState && ctx.globalState.get('mudadas')) || []
const sabemGemini = () => (ctx.globalState && ctx.globalState.get('gemini')) || []

const dela = r => r && orfaos.find(f => f.pid === r.pid || (f.sid === r.sessionId && vivo(f.pid)))
const orfao = r => !!dela(r) && !emOutra().has(r.pid)
const comecando = sid => orfaos.find(f => f.sid === sid && comeca(f))
const volta = (sid, r) => {
  const faz = Date.now() - ativou
  if (faz >= VOLTA_MS) return false
  const f = r ? dela(r) : comecando(sid)
  return !!f && ((!!f.lista && persiste()) || (!!r && faz < SAI * PRAZO.sai && emOutra().has(r.pid)))
}
const encerra = r => mesmo(r) && process.kill(r.pid)
const ocioso = (cfg, r, reabre) => r.status === 'idle' && !fundo(arquivo(cfg, r.cwd || '', r.sessionId), r.startedAt, reabre)
const NUVEM = /^(pro|max|team|enterprise)/
const temHora = (c, reabre) => c.status === 'idle' && !!c.reg && fundo(arquivo(c.cfg, c.reg.cwd || c.cwd, c.sid), c.reg.startedAt, reabre)

async function acolhe(t) {
  const p = await t.processId
  if (!p) return
  const f = daJanela(p)
  const nosso = f && doFilho(f)
  if (nosso && (f.de || {}).bilhete) fs.rm(f.de.bilhete, { force: true }, () => {})
  for (const c of abertas) {
    if (c.term || c.ligando || c.aplicando) continue
    const r = nosso && nosso.sessionId === c.sid ? nosso : vivoDe(c.cfg, c.sid)
    if (r && (r === nosso || r.pid === p)) return void (await c.adota(t, r.pid, f))
    if (!r && f && !nosso && f.sid === c.sid) return void (await c.adota(t, undefined, f))
  }
  if (!orfaos.includes(f)) return
  lembra(notaDe(f))
  if (!nosso) return
  soltas.add(nosso.pid)
  esperam.set(t, f)
  if (fechouAba) semAba()
}
const acolheTodos = () => Promise.race([espera(VIVO_MS), Promise.all(vscode.window.terminals.map(acolhe))])

async function recolhe() {
  await acolheTodos()
  const terminais = vscode.window.terminals
  const terms = await Promise.all(terminais.map(t => Promise.race([t.processId, espera(VIVO_MS)])))
  if (parou) return
  const delas = emOutra()
  const mudaram = String(orfaos.map(f => f.fica))
  orfaos = orfaos.filter(f => {
    const r = doFilho(f)
    if (!r && !comeca(f)) return false
    const { pid } = r || f
    if (terms.includes(f.pid) || terms.includes(pid) || delas.has(pid) || [...abertas].some(c => c.pid === pid)) return false
    f.fica = !!r && !ocioso(f.cfg, r)
    const vez = !f.fica && (r ? 'parado' : 'abrindo')
    if (vez && f.vez === vez) r ? encerra(r) : WIN || process.kill(pid)
    f.vez = vez
    return true
  })
  if (String(orfaos.map(f => f.fica)) !== mudaram) mudou()
  const xis = comXis()
  for (const f of xis) {
    const r = doFilho(f), t = terminais[terms.indexOf(f.pid)]
    const vez = !!t && (r ? ocioso(f.cfg, r) : !WIN && comeca(f)) && !naVista(t, (f.de || {}).mostrou) && ![...saindo].some(c => c.sid === f.sid)
    if (vez && parados.delete(f.pid)) semDono(f), termina(t, (r || f).pid, f.pid)
    else parados[vez ? 'add' : 'delete'](f.pid)
  }
  clearTimeout(recolhendo)
  if (orfaos.length || xis.length) recolhendo = setTimeout(recolhe, 3000)
}
const comXis = () => {
  const sumiu = sumida()
  return filhos().filter(f => vivo(f.pid) && (f.xis || (soltas.has(f.pid) && sumiu(f))) && ![...abertas].some(c => c.sid === f.sid))
}
const olhaXis = () => (clearTimeout(recolhendo), parou || (recolhendo = setTimeout(recolhe, Math.max(3000, ativou + VOLTA_MS - Date.now()))))
let parou = false
const naVista = (t, mostrou) => (t.aVista ? t.aVista() : !!mostrou && vscode.window.activeTerminal === t)
function termina(t, ...pids) {
  for (const p of pids) soltas.delete(p)
  t.dispose()
  setTimeout(mudou)
}
const parados = new Set()
const saindo = new Set()

let fechouAba
const daAba = t => /craude\.conversa$/.test((t.input || {}).viewType || '')
const abasNossas = () => vscode.window.tabGroups.all.flatMap(g => g.tabs).filter(daAba)
let lembradas = []
const liso = t => String(t || '').replace(/\s+/g, ' ').trim()
function porVer() {
  const abas = abasNossas()
  if (abas.length <= abertas.size) return []
  for (const c of abertas) {
    const n = abas.findIndex(t => liso(t.label) === liso(c.panel.title))
    if (n >= 0) abas.splice(n, 1)
  }
  return lembradas.filter(x => ![...abertas].some(c => c.sid === x.sid)).flatMap(x => {
    const n = abas.findIndex(t => liso(t.label) === x.titulo)
    return n < 0 ? [] : [{ x, aba: abas.splice(n, 1)[0] }]
  })
}
function sumida() {
  const restam = porVer()
  if (vindo.size || abasNossas().length > abertas.size + restam.length) return () => false
  return f => ![...abertas].some(c => c.sid === f.sid) && !restam.some(p => p.x.titulo === (lembradas.find(x => x.sid === f.sid) || {}).titulo)
}
let guardadas = ''
function guardaAbas(l) {
  if (Date.now() - ativou < VOLTA_MS) l = [...l, ...lembradas.filter(x => !l.some(y => y.sid === x.sid))]
  const js = JSON.stringify(l)
  if (js === guardadas || !ctx.workspaceState) return
  guardadas = js
  ctx.workspaceState.update('abas', l)
}
function semDono(f) {
  for (const m of porLer(f)) naoFoi(m.txt)
  if (filaDeAntes(f.sid).fila.length) fs.rmSync(arqFila(f.sid), { force: true })
}
async function semAba() {
  await espera(500)
  const sumiu = sumida()
  for (const [t, f] of esperam) {
    if (!sumiu(f)) continue
    esperam.delete(t)
    semDono(f)
    const r = doFilho(f)
    if (r && ocioso(f.cfg, r) && !naVista(t, (f.de || {}).mostrou)) termina(t, r.pid, f.pid)
    else lembra({ ...notaDe(f), xis: true }), olhaXis()
  }
}

const opcao = n => vscode.workspace.getConfiguration('craude').get(n)
const WIN = process.platform === 'win32'

const LUGARES = 'PATH="$PATH:$HOME/.local/bin:/opt/homebrew/bin"; '
function comoAbrir(args, bilhete) {
  const claude = opcao('claudePath') || 'claude'
  const casca = /\/(bash|zsh)$/.test(process.env.SHELL || '') ? process.env.SHELL : '/bin/bash'
  if (WIN) return [process.env.ComSpec || 'cmd.exe', ['/d', '/c', ...(bilhete ? ['if', 'exist', bilhete] : []), claude, ...args]]
  return [casca, bilhete ? ['-lc', LUGARES + 'command rm "$1" 2>/dev/null || exit 0; shift; exec "$0" "$@"', claude, bilhete, ...args] : ['-lc', LUGARES + 'exec "$0" "$@"', claude, ...args]]
}

let avisou
function avisaVelha(v) {
  const velha = antiga(v)
  if (avisou || !antiga(v, ATUAL.v) || (!velha && ctx.globalState && ctx.globalState.get('semModelo') === v)) return
  avisou = true
  if (!velha && ctx.globalState) ctx.globalState.update('semModelo', v)
  vscode.window.showInformationMessage(velha
    ? `Seu Claude Code (${v}) é antigo. Aqui ficam desligados: a economia, o limite da conta, o tamanho da conversa e o Ultracode.`
    : `Seu Claude Code (${v}) ainda não tem o ${ATUAL.nome}. Atualizado, ele vale nas próximas conversas.`, 'Atualizar').then(x => x && atualizaClaude(v)).catch(e => console.error('craude', e.code || e.name))
}
async function atualizaClaude(era) {
  vscode.window.showInformationMessage('Atualizando o Claude Code. Leva até uns 3 minutos, pode continuar usando.')
  await cli(BASE, ['update'], { prazo: 300000 })
  esqueceVersao()
  const { v } = await olhaClaude()
  if (v && v !== era) return void vscode.window.showInformationMessage(`Claude Code atualizado para ${v}.${antiga(v, ATUAL.v) ? ` Ainda é antigo para o ${ATUAL.nome}.` : ''} Vale nas próximas conversas.`)
  vscode.window.showWarningMessage('O Claude Code não se atualizou. Em um terminal, rode "claude update" para ver o motivo.')
}

const pastaAjuste = () => (ctx.globalStorageUri ? ctx.globalStorageUri.fsPath : path.join(os.tmpdir(), 'craude'))
const arqPergunta = c => (c.arqPerg = c.arqPerg || path.join(pastaAjuste(), 'pergunta-' + crypto.randomUUID() + '.json'))
const TELA = require('../media/conversa.json')
const palpite = require('./palpite')
const GANCHO = { hooks: { PreToolUse: [{ matcher: 'AskUserQuestion', hooks: [{ type: 'command', command: '[ -z "$CRAUDE_PERGUNTA" ] || cat > "$CRAUDE_PERGUNTA" 2>/dev/null || :',   timeout: 5 }] }], PermissionRequest: [{ hooks: [{ type: 'command', command: '[ -z "$CRAUDE_PERGUNTA" ] || { cat; echo; } >> "${CRAUDE_PERGUNTA%.json}-p.json" 2>/dev/null || :', timeout: 5 }] }] } }
GANCHO.hooks.PermissionRequest.push(PEDE.plano.GANCHO)
Object.assign(GANCHO.hooks, segura.GANCHO)
for (const [quando, g] of Object.entries(CANCELA.GANCHOS)) GANCHO.hooks[quando] = [...(GANCHO.hooks[quando] || []), g]

function terminal(c, args) {
  c.bilhete = path.join(pastaAjuste(), 'vez-' + crypto.randomUUID())
  fs.mkdirSync(pastaAjuste(), { recursive: true })
  fs.writeFileSync(c.bilhete, '')
  c.lista = persiste() && !digitam()
  if (c.lista && !naTela().length) daPessoa()
  const [shellPath, shellArgs] = comoAbrir(args, c.bilhete)
  return vscode.window.createTerminal({
    name: `Claude: ${(c.info().nome || 'Nova conversa').slice(0, 40)}`,
    iconPath: vscode.Uri.joinPath(ctx.extensionUri, 'media', 'icone.svg'),
    hideFromUser: !c.lista,
    location: 1,
    cwd: c.cwd,
    env: { ...(opcao('saveTokens') !== false ? economia.ajudantes(c.ajuste().modelo, padrao(c.cfg).esforco) : {}), ...(opcao('environment') || {}), CLAUDE_CONFIG_DIR: c.cfg === BASE ? null : c.cfg, ...(args.includes('--autocompact') ? { CLAUDE_CODE_AUTO_COMPACT_WINDOW: null, ...(c.contexto() > CURTO ? { CLAUDE_CODE_DISABLE_1M_CONTEXT: null } : {}) } : {}), CRAUDE_PERGUNTA: arqPergunta(c), CRAUDE_CANCELA: CANCELA.pasta(),...(mudadas().includes(c.sid) ? { CLAUDE_CODE_DISABLE_ACCOUNT_DIALOG: '1' } : {}), ...c.leitura() },
    shellPath,
    shellArgs,
  })
}

function cli(cfg, args, { cwd, mais, prazo = 20000 } = {}) {
  const env = { ...process.env, ...(opcao('environment') || {}), ...mais, CLAUDE_CONFIG_DIR: cfg }
  if (cfg === BASE) delete env.CLAUDE_CONFIG_DIR
  return new Promise(ok => cp.execFile(...comoAbrir(args), { cwd, env, timeout: prazo, windowsHide: true }, (e, out) => ok(String(out || ''))).stdin.end())
}

async function olhaClaude() {
  const r = await versao(...comoAbrir(['--version']), { ...process.env, ...(opcao('environment') || {}) })
  if (r.falta) vscode.window.showErrorMessage(`O CRAUDE precisa do Claude Code, que não foi achado neste computador. Instale, ${process.platform === 'darwin' ? `saia do ${edicao.editor(vscode)} com Cmd+Q, abra` : `feche e abra o ${vscode.casa ? 'CRAUDE' : edicao.editor(vscode)} e tente`} de novo.`, 'Como instalar').then(x => x && vscode.env.openExternal(vscode.Uri.parse('https://code.claude.com/docs/pt/setup')))
  return r
}

function entra(cfg, nome, email) {
  const [shellPath, shellArgs] = comoAbrir(['auth', 'login', ...(serve(email) ? ['--email', email] : [])])
  const t = vscode.window.createTerminal({ name: `Entrar: ${nome}`, env: { ...(opcao('environment') || {}), CLAUDE_CONFIG_DIR: cfg === BASE ? null : cfg }, shellPath, shellArgs, isTransient: true })
  t.show()
  return t
}

async function terminalDe(pid) {
  const alvo = [pid, pai(pid)].filter(Boolean)
  for (const t of vscode.window.terminals) if (alvo.includes(await t.processId)) return t
  return [...abertas].filter(c => c.pid === pid).map(c => c.term)[0]
}

function abreFora(arq) {
  const roda = (c, a) => cp.spawn(c, a, { detached: true, stdio: 'ignore' }).on('error', e => vscode.window.showErrorMessage('CRAUDE: ' + e.message)).unref()
  if (vscode.env.remoteName && vscode.env.remoteName !== 'wsl') return vscode.commands.executeCommand('vscode.open', vscode.Uri.file(arq), { viewColumn: vscode.ViewColumn.Beside })
  if (WIN) return roda('explorer.exe', [arq])
  if (process.platform === 'darwin') return roda('open', [arq])
  if (!fs.existsSync('/mnt/c')) return roda('xdg-open', [arq])
  cp.execFile('wslpath', ['-w', arq], (e, win) => (e ? vscode.window.showErrorMessage('CRAUDE: ' + e.message) : roda('explorer.exe', [win.trim()])))
}

const DA_PESSOA = ['manda', 'segue', 'nova', 'entra', 'anexa', 'abre', 'arquivo', 'link']
const simples = v => v === null || !['object', 'function', 'symbol'].includes(typeof v) || ([Array.prototype, Object.prototype, Map.prototype].includes(Object.getPrototypeOf(v)) && (v instanceof Map ? [...v].flat() : Object.values(v)).every(simples))

const confiou = new Set()
async function deixa(cfg, cwd) {
  if (vscode.workspace.isTrusted === false) {
    const x = await vscode.window.showWarningMessage('Esta janela está em modo restrito, e nele o Claude não abre.', { modal: true, detail: `O ${edicao.editor(vscode)} faz isso com uma pasta nova. Se você conhece o que está nela, confie na pasta e clique em Nova conversa de novo.` }, 'Confiar na pasta')
    if (x) vscode.commands.executeCommand('workbench.trust.manage')
    return ''
  }
  const c = confianca(cfg, cwd, contas())
  if (c !== 'nao' || confiou.has(cwd)) return c
  const toda = cwd === os.homedir()
  const detail = toda ? `O Claude vai poder ler e mudar tudo o que está nela (${cwd}). Para limitar, cancele e abra só a pasta do seu projeto.` : `${cwd}\n\nO Claude vai poder ler e rodar o que está nela. Confirme só se você conhece esta pasta.`
  if ((await vscode.window.showWarningMessage(toda ? 'Abrir o Claude na sua pasta pessoal inteira?' : `Você confia na pasta ${path.basename(cwd)}?`, { modal: true, detail }, 'Confiar')) !== 'Confiar') return ''
  confiou.add(cwd)
  return c
}

const TEMPORARIAS = ['/tmp', '/private/tmp', '/private' + os.tmpdir(), '/Volumes']
let limites = { ajudaFora() {}, le() {}, grava() {}, leitura() {}, outra() {}, vazia() {}, abrindo() {} }

const arqFila = sid => path.join(pastaAjuste(), `fila-${sid}.json`)
const deJanela = f => mesmo({ pid: f.janela, procStart: f.procStart }) && (!!f.procStart || f.gravada > Date.now() - os.uptime() * 1000)
function leFila(sid) {
  const f = JSON.parse(fs.readFileSync(arqFila(sid), 'utf8'))
  return { ...f, gravada: fs.statSync(arqFila(sid)).mtimeMs }
}
function filaDeAntes(sid) {
  try {
    const f = leFila(sid)
    return deJanela(f) ? { fila: [] } : f
  } catch {
    return { fila: [] }
  }
}
function presa(sid) {
  try {
    const f = leFila(sid)
    return f.janela !== process.pid && deJanela(f)
  } catch {
    return false
  }
}
function porLer(f) {
  const { fila, resumo } = filaDeAntes(f.sid)
  const foram = fila.filter(m => m.t)
  if (!foram.length) return fila
  try {
    const { status } = doFilho(f) || {}
    if (resumo && status === 'busy') return fila.filter(m => !m.t)
    const l = new Leitor(f.cfg, '', f.sid), q = new Fila()
    q.minhas = foram.map(m => ({ ...m, olha: true }))
    l.abre()
    l.alcanca(foram[0].t)
    q.confere(l.espera, status)
    return fila.filter(m => !m.t || q.minhas.some(x => x.id === m.id && q.mudo(x)))
  } catch (e) {
    console.error('craude', e)
    return fila
  }
}
function avisaFila() {
  for (const f of new Map(orfaos.map(f => [f.sid, f])).values()) {
    const [m] = vindo.has(f.sid) || [...abertas].some(c => c.sid === f.sid) ? [] : porLer(f)
    if (m) vscode.window.showInformationMessage(`Sua mensagem ainda não foi enviada: “${m.txt.length > 60 ? m.txt.slice(0, 60) + '…' : m.txt}”`, 'Abrir').then(x => x && vscode.commands.executeCommand('craude.ir', f.sid, f.cfg))
  }
}
const naoFoi = txt => vscode.window.showWarningMessage('Sua mensagem não foi enviada.', 'Copiar').then(x => x && vscode.env.clipboard.writeText(txt))
function gravou(cfg, pid) {
  try {
    return fs.statSync(path.join(cfg, 'sessions', pid + '.json')).mtimeMs
  } catch {
    return Date.now()
  }
}

class Conversa {
  constructor(panel, { cfg, cwd, sid, escolha }, herda) {
    Object.assign(this, { panel, cfg, cwd, sid, status: 'parada', visto: undefined, trava: false, mandou: 0, escolha: escolha || {}, quer: {}, fazendo: 0 })
    this.leitor = new Leitor(cfg, cwd, sid)
    this.fila = new Fila()
    if (!herda) this.pega()
    this.mostraDe()
    abertas.add(this)
    lembradas = lembradas.filter(x => x.sid !== sid)
    this.ouvidos = [
      panel.webview.onDidReceiveMessage(m => {
        const mao = !DA_PESSOA.includes(m.tipo)
        this.acorda()
        this.fazendo += mao
        this.recebe(m).catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message)).finally(() => (this.fazendo -= mao))
      }),
      panel.onDidChangeViewState(() => (this.mudouVista(), setTimeout(mudou))),
      panel.onDidDispose(() => this.fecha()),
    ]
    if (herda) this.herda(herda)
    panel.webview.html = this.html()
    this.gira()
    if (this.repo && this.repo.vai) this.confere(this.repo.forca)
    setTimeout(mudou)
  }

  ocupada() {
    return !!(this.ligando || this.aplicando || this.digita || this.fazendo || this.confirmando)
  }

  junta() {
    const { panel, term, alvos, ultimo, gasto, selo, raizes, pendentes, fazendo, fila, telaAberta, dito, leitor: l, ...resto } = this
    const b = this.agenda && this.parouNoLimite()
    return { panel, term, fila: { ...fila }, lido: l.arq && { inicio: l.inicio, tam: l.tam, volta: l.volta, recado: l.recado }, limite: b && b.disse, dados: Object.fromEntries(Object.entries(resto).filter(([, v]) => simples(v))) }
  }

  larga() {
    clearTimeout(this.relogio)
    clearTimeout(this.acordando)
    for (const o of this.olhos || []) if (o) o.para()
    for (const d of this.ouvidos || []) if (d && d.dispose) d.dispose()
    repo.solta(this)
    this.guardaFila(0)
    Object.assign(this, { fechada: true, largada: true, term: undefined, pid: undefined, agenda: undefined, quer: {}, lote: NaN })
  }

  herda({ term, fila, lido, limite, dados }) {
    Object.assign(this, structuredClone(dados), { term, voltou: true, filaDita: '' })
    Object.assign(this.fila, structuredClone(fila))
    this.desenha()
    if (this.panel.visible) this.pronto = false
    this.leitor = new Leitor(this.cfg, this.cwd, this.sid)
    if (lido) {
      Object.assign(this.leitor, { volta: lido.volta, recado: lido.recado })
      this.leitor.abre(lido.tam, lido.inicio)
    }
    const b = this.agenda && this.parouNoLimite()
    if (this.agenda) this.agenda = b && b.disse === limite ? { ...this.agenda, n: b.n } : undefined
    if (term && this.adotado && nasceuAqui(term)) this.nossa()
    else if (term && !this.pid && !this.casca) term.processId.then(p => (this.casca = p))
    for (const m of this.fila.minhas.filter(m => this.fila.mudo(m))) this.retoma(m)
    for (const m of this.fila.minhas.filter(m => !m.t)) m.indo = true, this.leva(m).catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message))
  }

  mostraDe() {
    if ((this.raizes || []).some(p => (this.cwd + path.sep).startsWith(p + path.sep))) return
    this.raizes = [os.homedir(), os.tmpdir(), ...(WIN ? [] : TEMPORARIAS), ...(fs.existsSync('/mnt/c') ? ['/mnt'] : []), ...(vscode.workspace.workspaceFolders || []).map(w => w.uri.fsPath), this.cwd]
    this.panel.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(ctx.extensionUri, 'media'), ...this.raizes.map(p => vscode.Uri.file(p))] }
  }

  posta(m) {
    if (!this.fechada) this.panel.webview.postMessage(m)
  }

  html() {
    const w = this.panel.webview
    const f = n => w.asWebviewUri(vscode.Uri.joinPath(ctx.extensionUri, 'media', n))
    const passe = crypto.randomBytes(16).toString('hex')
    const corpo = fs.readFileSync(path.join(ctx.extensionUri.fsPath, 'media', 'conversa.html'), 'utf8')
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${w.cspSource} data:; style-src ${w.cspSource} 'unsafe-inline'; script-src 'nonce-${passe}'">
<link rel="stylesheet" href="${f('conversa.css')}"></head>${edicao.corpo()}${corpo}${TELA.map(n => `<script nonce="${passe}" src="${f(n)}"></script>`).join('')}</body></html>`
  }

  liga(args) {
    this.status = 'abrindo'
    this.ligou = Date.now()
    return (this.ligando = this.ligando || this.ligaJa(args).finally(() => (this.ligando = undefined)))
  }

  async ligaJa(args) {
    const { v, falta } = await olhaClaude()
    if (this.fechada && !this.pendentes) return
    if (falta) return void (this.status = 'parada')
    this.v = v
    this.velha = antiga(v)
    if (!login(this.cfg).chave) avisaVelha(v)
    await ouve()
    const confia = await deixa(this.cfg, this.cwd)
    if (!confia) {
      if (!this.temConversa() && !this.fechada) this.panel.dispose()
      return
    }
    if (this.fechada) return
    if (!(await this.reserva())) return
    this.retomou = args[0] === '--resume' ? this.sid : undefined
    this.term = terminal(this, [...args, ...this.bandeiras(args[0] === '--session-id')])
    this.mostrou = this.digita = this.adotado = false
    this.fechou = ''
    this.casca = undefined
    this.status = 'abrindo'
    this.pid = undefined
    this.ligou = Date.now()
    this.term.processId.then(p => ((this.casca = p), p && this.anota()))
    if (confia !== 'sim') this.confirmando = this.confirma(this.term).finally(() => (this.confirmando = undefined))
  }

  async reserva() {
    const onde = limites.abrindo && limites.abrindo()
    if (!onde) return true
    const arq = path.join(onde, this.sid + '.json')
    const outro = () => { const r = vivoDe(this.cfg, this.sid); return !!r && r.pid !== this.morre }
    for (const fim = Date.now() + ABRE_MS; ; await espera(200)) {
      let minha = false
      try {
        minha = trava.pega(arq)
      } catch (e) {
        console.error('craude', e)
        return true
      }
      if (minha && !outro()) return !!(this.reservou = arq)
      if (minha) trava.larga(arq)
      if (minha || outro() || this.fechada || Date.now() > fim) break
    }
    this.status = 'fora'
    this.viu = 0
    return false
  }

  soltaReserva() {
    if (this.reservou) trava.larga(this.reservou)
    this.reservou = ''
  }

  async confirma(t) {
    await t.processId
    while (this.term === t && !this.pid && estreia(this.cfg)) await espera(1200)
    const [aqui, casa] = [this.cwd, os.homedir()].map(p => fs.realpathSync(p))
    for (let n = 0; n < 6; n++) {
      await espera(1200)
      if (this.term !== t || this.pid || (n && aqui === casa) || confianca(this.cfg, aqui, []) === 'sim') return
      t.sendText('\x1b[B\r', false)
    }
  }

  fala() {
    const { remoteName } = vscode.env
    return vscode.casa ? 'navegador' : remoteName === 'wsl' || (!remoteName && process.platform === 'win32') ? 'windows' : ''
  }

  info() {
    const v = acha(this.sid) || {}
    const nome = v.nome || this.leitor.titulo || (this.reg && this.reg.nameSource !== 'derived' && this.reg.name) || ''
    return {
      sid: this.sid, cfg: this.cfg, deepseek: !!login(this.cfg).chave || undefined, cwd: this.cwd, pasta: projeto.nome(this.cwd), repo: repo.mostra(this), vazia: this.vazia(), nome, status: this.voltando ? 'voltando' : this.status, voltou: this.leitor.recado, dito: this.dito, tela: !!this.telaAberta, terminal: !!this.term, nuvem: NUVEM.test(login(this.cfg).tipo) && !antiga(this.v, '2.1.340'), trava: this.trava, estreia: !!this.estreia, solta: !!this.solta, chega: !!this.chega, fechou: this.fechou === 'saiu' && !this.cortada() ? '' : this.fechou || '', antes: this.status === 'fora' && this.solta ? { desde: this.leitor.pedido.desde, ajudantes: this.ajudantes || 0, fundo: this.foraFaz !== 'busy', marcado: this.foraFaz === 'idle', pergunta: this.foraFaz === 'waiting' } : null, cego: !!this.cego, velha: !!this.velha, semAgentes: padrao(this.cfg).semAgentes, pede: this.pede(),
      ctx: this.leitor.ctx, pensou: this.leitor.pz, pedido: this.status === 'busy' ? { desde: this.leitor.pedido.desde, tokens: this.leitor.pedido.tokens } : null, ajuste: this.ajuste(), escolha: this.escolha, celular: (this.pid && this.reg && this.reg.bridgeSessionId) || '', visto: this.visto, temAntes: this.leitor.temAntes(), cortada: this.leitor.inicio > 0, barrado: this.barrado(), fria: this.fria(), fila: this.fila.lista(this.leitor.espera, this.naFila()), resumindo: this.fila.resumo, fala: this.fala(),
    }
  }

  ajuste() {
    const l = this.leitor
    const p = padrao(this.cfg)
    const dito = l.dito && [...modelos(this.cfg).atuais, ...modelos(this.cfg).outros].find(m => m.nome === l.dito)
    const f = { ...this.fixo, ...this.quer }
    const modelo = f.modelo || (dito && dito.id) || l.modelo || this.escolha.modelo || p.modelo
    return {
      modelo, nome: nomeDe(modelo, this.cfg) || 'Modelo padrão', modo: f.modo || l.modo || this.escolha.modo || p.modo,
      ultra: this.ultra(), contexto: this.contexto() || 0, teto: p.teto(modelo),
      esforco: f.esforco || (l.esforco === undefined ? this.escolha.esforco || p.esforco : l.esforco), vai: 'esforco' in this.quer, espera: Object.keys(this.quer).some(k => (k === 'contexto' ? this.tamanhoNao() : k !== 'ultra' || this.quer.ultra === 'on')),
    }
  }

  contexto() {
    if (this.velha) return 0
    return this.quer.contexto || this.escolha.contexto || limites.le(this.sid)
  }

  limita(n) {
    const contexto = n === 'auto' ? undefined : n - FOLGA
    delete this.quer.contexto
    this.escolha = { ...this.escolha, contexto }
    limites.grava(this.sid, contexto)
    this.leitor.janela = undefined
  }

  valeu(n) {
    if (this.quer.contexto === n) this.quer = Object.fromEntries(Object.entries(this.quer).filter(([k]) => k !== 'contexto'))
    this.tinha = { ...this.tinha, contexto: n }
  }

  ultra() {
    if (this.quer.ultra) return this.quer.ultra === 'on'
    const l = this.leitor, vive = this.pid || this.term, desde = this.ligou || (this.reg && this.reg.startedAt) || Infinity
    if (l.ultraT > (this.ultraDito || { t: 0 }).t) (this.ultraDito = { t: l.ultraT, sim: l.ultra }), vive && this.anota()
    if (vive && l.inicio > 0 && desde < Infinity && !this.buscaUltra) this.buscaUltra = this.achaUltra(desde)
    const dito = this.ultraDito && this.ultraDito.t > desde ? this.ultraDito : undefined
    if (dito && dito.t > (this.quisUltra || 0)) this.escolha.ultra = dito.sim ? 'on' : 'off'
    if (!vive) return this.escolha.ultra === 'on'
    return dito ? dito.sim : !!this.nasceuUltra
  }

  async achaUltra(desde) {
    try {
      const x = await this.leitor.ultraDeAntes(Math.max(desde, (this.ultraDito || { t: 0 }).t))
      if (x && x.t > (this.ultraDito || { t: 0 }).t) (this.ultraDito = x), this.anota()
    } catch (e) {
      console.error('craude', e.code || e.name)
    }
  }

  emVigor() {
    return this.quer.contexto && this.tinha ? this.tinha.contexto : this.contexto()
  }

  seguraResumo() {
    try {
      const g = consumo(this.sid, this.cfg)
      segura.passo(this, { ajudantes: g.ajudantes, teto: this.emVigor() || g.teto })
    } catch (e) {
      console.error('craude', e.code || e.name)
    }
  }

  mede() {
    const { equipe, ...g } = { ...consumo(this.sid, this.cfg), ctx: this.leitor.ctx, custo: this.custo }
    const { arq } = this.leitor
    if (limites.dados && arq && !login(this.cfg).chave) custo.passo(this, arq, limites.dados(), r => {
      if (this.leitor.arq !== arq) return
      this.custo = r
      if (this.pronto && !this.fechada && this.panel.visible) this.mede()
    }).catch(e => console.error('craude', e.code || e.name))
    obra.mostra(this, equipe, g)
    this.ajudantes = g.ajudantes
    g.teto = this.emVigor() || g.teto
    const s = JSON.stringify(g)
    if (s === this.gasto) return
    this.gasto = s
    this.veste(g.conta, g)
    this.posta({ t: 'gasto', gasto: g })
  }

  veste(c, g) {
    if (!c) return
    this.titulo()
    this.roupa = roupa(c, g)
    this.desenha()
  }

  desenha() {
    try {
      const l = this.roupa || consumo(this.sid, this.cfg)
      const [c, g] = Array.isArray(l) ? l : l && l.conta ? roupa(l.conta, { ...l, ctx: undefined }) : []
      const arq = selo(pastaAjuste(), c, { ...g, estado: this.sinal, acao: this.acaoAgora })
      if (arq !== this.selo) this.panel.iconPath = vscode.Uri.file((this.selo = arq))
    } catch (e) {
      console.error('craude', e)
    }
  }

  troca(m) {
    const novo = Object.fromEntries(['modelo', 'esforco', 'modo', 'ultra', 'contexto', 'tudo'].filter(k => m[k]).map(k => [k, m[k]]))
    if (!Object.keys(this.quer).length) this.tinha = { escolha: this.escolha, contexto: this.contexto() }
    this.escolha = { ...this.escolha, ...novo }
    if (novo.ultra) this.quisUltra = Date.now()
    if (novo.contexto) limites.grava(this.sid, novo.contexto), this.tamanhoDeve && (this.tamanhoDeve.outra = true)
    this.fixo = { ...this.fixo, ...novo }
    this.fixoEm = this.leitor.respondeu
    this.quer = { ...this.quer, ...novo }
    this.passo()
  }

  temConversa() {
    return this.leitor.itens.some(i => i.k === 'voce' || i.k === 'casca')
  }

  vazia() {
    return !this.temConversa() && !this.mandou && !this.pendentes && !this.fila.minhas.length
  }

  mudaPasta(cwd) {
    this.cwd = cwd
    this.mostraDe()
    if (!this.term && !this.ligando) return this.trocaSid(crypto.randomUUID())
    this.quer = { ...this.quer, pasta: cwd }
    this.passo()
  }

  confere(forca) {
    return repo.confere(this, trabalham, forca)
  }

  naHora() {
    if (this.quer.ultra === 'on' && !this.nasceuUltra && (this.nasceuLeve || padrao(this.cfg).agentesFora)) return false
    return !this.velha && this.temConversa() && Object.keys(this.quer).every(k => k === 'esforco' || k === 'ultra')
  }

  aplica() {
    if (this.aplicando || this.digita || !Object.keys(this.quer).length) return
    if (this.ligando) return
    if (!this.term) return void (this.quer = {})
    if (this.tamanhoJa() && Object.keys(this.quer).length === 1) return
    if (this.fila.minhas.some(m => this.fila.mudo(m))) return
    const cedo = this.quer.pasta && !this.pid
    if (!cedo && (!this.pid || this.mandou || !['idle', 'shell'].includes(this.status))) return
    const so = this.naHora()
    if (!so && !cedo && this.status !== 'idle') return
    if (!so && !cedo && !this.podePerder && temHora(this, true)) return this.perguntaPerde()
    const q = this.quer
    let ficou
    const abre = async () => void (ficou = (await this.reabre()) === false)
    this.aplicando = (async () => {
      if (!so) return abre()
      if (q.esforco && !(await this.esforcoNaHora(q.esforco))) {
        this.passo()
        if (this.status === 'idle' && !temHora(this, true)) return abre()
        this.fixo = this.escolha.esforco = undefined
        vscode.window.showWarningMessage('CRAUDE: não deu para trocar o esforço agora, porque algo ainda roda ao fundo. Tente quando terminar.')
      }
      if (q.ultra) await this.ultraNaHora(q.ultra)
    })().catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message)).finally(() => {
      this.aplicando = this.podePerder = undefined
      this.fixoEm = this.leitor.respondeu
      if (!ficou) this.quer = Object.fromEntries(Object.entries(this.quer).filter(([k, v]) => q[k] !== v))
      this.passo()
    })
  }

  tamanhoJa() {
    const n = this.quer.contexto
    if (!n || this.velha || !this.pid || !this.temConversa() || this.tamanhoNao()) return false
    if (this.status === 'idle' && !temHora(this, true)) return false
    const d = this.tamanhoDeve
    if (this.tamanhoVai || (d && !d.vale && !d.nao) || this.mandou || !['idle', 'shell', 'busy'].includes(this.status) || this.naFrente()) return true
    this.tamanhoVai = this.noLugar(() => comandos.tamanhoNaHora(this, n, abertas)).catch(e => console.error('craude', e)).finally(() => (this.tamanhoVai = undefined))
    return true
  }

  perguntaPerde() {
    if (this.perguntou || !this.panel.visible) return
    this.perguntou = vscode.window.showWarningMessage('O Claude marcou de continuar sozinho mais tarde.', { modal: true, detail: 'Para fazer essa mudança a conversa abre de novo, e o que ele marcou se perde.' }, 'Mudar mesmo assim').then(x => {
      this.perguntou = undefined
      if (this.fechada) return
      if (x) this.podePerder = true
      else {
        const { escolha, contexto } = this.tinha || { escolha: {} }
        if (this.quer.contexto) limites.grava(this.sid, contexto || undefined)
        Object.assign(this, { quer: {}, fixo: undefined, escolha })
      }
      this.passo()
    })
  }

  async comando(txt) {
    await this.limpaLinha()
    if (!this.term) return
    this.term.sendText('\x15' + txt, false)
    await espera(250)
    if (this.term) this.term.sendText('\r', false)
  }

  tamanhoNao() {
    const d = this.tamanhoDeve
    return comandos.tamanhoFixo(this.cfg, this.cwd) || (!!d && !!d.nao && !d.outra && d.pus === this.quer.contexto + FOLGA)
  }

  async escreve(txt) {
    this.term.sendText('\x15' + txt, false)
    await espera(250)
    this.sobra = apaga([txt])
    if (!this.term || this.pedindo()) return false
    this.term.sendText('\r', false)
    return true
  }

  async ate(f, ms) {
    for (const fim = Date.now() + ms; Date.now() < fim; await espera(120)) {
      try {
        if (f()) return true
      } catch (e) {
        console.error('craude', e)
      }
    }
    return false
  }

  async esforcoNaHora(nivel) {
    const aberto = () => (registro(this.cfg, this.pid) || {}).waitingFor === 'dialog open'
    const antes = this.leitor.trocas
    await this.comando('/effort')
    if (!(await this.ate(aberto, 3000))) return false
    this.term.sendText('\x1b[D'.repeat(ESFORCOS.length + 1), false)
    await espera(200)
    const n = ESFORCOS.indexOf(nivel)
    if (n) this.term.sendText('\x1b[C'.repeat(n), false)
    await espera(200)
    this.term.sendText('s', false)
    if (await this.ate(() => (this.passo(), this.leitor.trocas > antes), 3000)) return true
    if (aberto()) this.term.sendText('\x1b', false)
    return false
  }

  async ultraNaHora(v) {
    const antes = this.leitor.trocas
    await this.comando('/effort ultracode ' + v)
    if (await this.ate(() => (this.passo(), this.leitor.trocas > antes), 5000)) return
    this.escolha.ultra = undefined
    this.mostraTerminal()
  }

  async reabre() {
    const quieto = this.status === 'idle'
    this.ultra(), await this.buscaUltra
    if (quieto && (registro(this.cfg, this.pid) || {}).status === 'busy') return false
    this.escolha.ultra = this.ultra() ? 'on' : 'off'
    const velho = this.pid
    const reg = registro(this.cfg, velho)
    const temConversa = this.temConversa()
    const t = this.term
    this.term = this.pid = undefined
    this.status = 'abrindo'
    this.ligou = Date.now()
    if (this.adotado) mesmo(reg) && process.kill(velho)
    else t.dispose()
    if (!(await this.ate(() => !vivo(velho), 5000)) && mesmo(reg)) process.kill(velho)
    await this.ate(() => !vivo(velho), 2000)
    if (this.fechada) return
    if (!temConversa) this.trocaSid(crypto.randomUUID())
    await this.liga(temConversa ? ['--resume', this.sid] : ['--session-id', this.sid])
    this.leitor.dito = ''
    if (await this.ate(() => (this.acha(), this.pid), ABRE_MS)) await espera(700)
  }

  jeito() {
    const fora = limites.ajudaFora ? limites.ajudaFora(this.cwd) : ''
    this.nasceuGemini = ajudas.quais(fora)
    const txt = [opcao('shortAnswers') !== false && economia.CURTO_TXT, opcao('saveTokens') !== false && economia.TRABALHO_TXT + (this.nasceuLeve ? economia.LEVE_TXT : ''), fora].filter(Boolean).join('\n')
    if (!txt) return []
    const arq = path.join(pastaAjuste(), `jeito${fora ? '-gemini' : ''}${this.nasceuLeve ? '-leve' : ''}.md`)
    fs.writeFileSync(arq, txt)
    return ['--append-system-prompt-file', arq]
  }

  extras() {
    const n = this.contexto() || (!this.velha && nosso(this.cfg, this.ajuste().modelo, this.leitor.ctx))
    const ultra = this.nasceuUltra = !this.velha && this.ultra()
    const pediu = i => economia.pedeTudo((i.txt || '').replace(/^Você usou /, ''))
    const tudo = this.nasceuTudo = !!this.nasceuTudo || ultra || this.escolha.tudo === 'on' || this.fila.minhas.some(pediu) || this.leitor.itens.some(i => (i.k === 'voce' || i.k === 'aviso') && pediu(i))
    this.nasceuLeve = !this.velha && !tudo && opcao('saveTokens') !== false
    if (n) limites.grava(this.sid, n)
    if (this.velha) return []
    const flags = n ? ['--autocompact', String(n + FOLGA)] : []
    const pasta = limites.leitura()
    const arq = path.join(pastaAjuste(), `${CANCELA.AJUSTE}${path.basename(this.cfg)}${ultra ? '-ultracode' : tudo ? '-completo' : ''}.json`)
    fs.mkdirSync(pastaAjuste(), { recursive: true })
    fs.writeFileSync(arq, JSON.stringify({ showThinkingSummaries: true,   ...PEDE.pergunta.ganchos(WIN ? {} : GANCHO), ...(ultra ? { ultracode: true, disableWorkflows: false   } : {}), ...(opcao('saveTokens') !== false ? economia.tetos(this.cfg, process.env, this.nasceuLeve) : {}), ...(pasta ? { statusLine: linha(this.cfg).statusLine } : {}) }))
    return [...flags, ...this.jeito(), '--settings', arq]
  }

  leitura() {
    const pasta = limites.leitura()
    if (!pasta) return {}
    fs.mkdirSync(pasta, { recursive: true })
    return { CRAUDE_LIMITE: arqLeitura(pasta, this.cfg, crypto.randomUUID()), ...(WIN ? { CRAUDE_STATUS: linha(this.cfg).sua } : {}) }
  }

  bandeiras(nova) {
    const { modelo, esforco, modo } = nova ? this.escolha : this.ajuste()
    this.nasceuModo = modo
    return [...(modelo ? ['--model', modelo] : []), ...(esforco ? ['--effort', esforco] : []), ...(modo ? ['--permission-mode', modo] : []), ...this.extras()]
  }

  diz(txt, ops = []) {
    this.dito = { n: (this.ditos = (this.ditos || 0) + 1), txt, ops }
    this.passo()
    return true
  }

  gaveta() {
    const u = this.leitor.itens.findLast(i => i.k === 'fala' || i.k === 'voce')
    if (!u || u === this.viGaveta) return
    this.viGaveta = u
    if (u.k === 'fala' && economia.pedeTudo(u.txt)) this.dito = { n: (this.ditos = (this.ditos || 0) + 1), txt: 'Para isso o Claude precisa de ferramentas que ficam na gaveta, para gastar menos.', ops: [{ nome: 'Pegar e continuar', txt: 'ferramentas completas' }] }
  }

  async escolhe(m) {
    const o = this.dito && this.dito.n === m.n && this.dito.ops[m.op]
    if (!o) return
    this.dito = undefined
    if (o.limpa) await this.limpaJa()
    else if (o.fecha) await this.fechaTela()
    else if (o.passa || /^\/effort /.test(o.txt)) await this.mandaDaqui(o.txt)
    else if (o.txt) await this.manda(o.txt)
    this.passo()
  }

  async mandaDaqui(txt, id) {
    this.dito = undefined
    const vai = comandos.aqui(this, txt, vscode, consumo(this.sid, this.cfg).conta)
    if (vai !== undefined) return this.manda(vai, id)
    this.ultimo = ''
    this.passo()
  }

  trabalha() {
    if (this.status !== 'busy') return false
    const u = this.leitor.itens.findLast(i => ['voce', 'casca', 'passo', 'fala', 'fim'].includes(i.k) && !i.local || i.parou || i.pede)
    return !!this.mandou || (u ? !(u.k === 'fim' || u.parou) : !this.leitor.itens.length)
  }

  aCaminho() {
    return this.fila.minhas.some(m => !comando(m.txt))
  }

  async limpaJa() {
    this.diz('Parando para limpar…')
    await this.ate(() => (this.passo(), this.trabalha() || !this.aCaminho()), 5000)
    for (let k = 0; k < 3 && this.trabalha(); k++) await this.para()
    this.dito = undefined
    await this.manda('/clear')
  }

  async tela(m, txt, sabida) {
    const dialogo = () => (registro(this.cfg, this.pid) || {}).waitingFor === 'dialog open'
    const linha = () => { const c = this.leitor.espera.comando; return !!c && c.t >= m.t - 1000 && txt.split(/\s/)[0] === c.txt }
    if (!(await this.ate(() => !this.aplicando && this.ultimoTxt === txt && (dialogo() || (sabida && (this.passo(), linha()))), sabida ? 1200 : 5000)) && !sabida) return
    if (dialogo()) await espera(200), this.passo()
    if (!this.term || linha()) return
    const antes = this.mostrou, provado = dialogo()
    this.telaAberta = txt
    this.fila.tira(m)
    this.mostraTerminal(true)
    this.diz(`${txt.split(/\s/)[0]} abriu no terminal.`, [{ nome: 'Fechar essa tela', fecha: true }])
    const { n } = this.dito
    while (this.term && !this.fechada && !this.largada && this.telaAberta === txt && !(provado ? !dialogo() : linha())) await espera(provado ? 300 : 1000), provado || this.passo()
    if (this.telaAberta === txt) this.telaAberta = ''
    if (this.dito && this.dito.n === n) this.dito = undefined
    if (!antes && this.term && !this.largada) this.mostrou = false, this.term.hide && this.term.hide()
    this.passo()
  }

  async fechaTela() {
    for (let k = 0; k < 4 && this.telaAberta && this.term && !this.trabalha(); k++) {
      const via = this.pedindo()
      this.term.sendText('\x1b', false)
      await this.ate(() => !this.telaAberta || (via && !this.pedindo()), 1200)
      if (!this.pedindo()) this.telaAberta = ''
    }
  }

  async celular(desliga) {
    const ligado = () => !!(registro(this.cfg, this.pid) || {}).bridgeSessionId
    if (this.pid && ligado() !== !!desliga) return desliga || this.posta({ t: 'menu', id: 'celular' })
    if (desliga && this.status !== 'idle') return this.diz('Dá para desligar quando ele terminar.')
    this.diz(desliga ? 'Desligando do celular…' : 'Ligando no celular…')
    let foi
    await this.naVez(() => this.entrega({ txt: '' }, async () => (foi = await this.fone(desliga))))
    this.diz(foi === undefined ? 'Não deu: antes, responda o que ele pergunta.' : !foi ? 'O Claude não aceitou. O motivo está no terminal.' : desliga ? 'Desligado do celular.' : 'Ligado no celular. A conversa já aparece no app do Claude.')
  }

  async fone(desliga) {
    const reg = () => registro(this.cfg, this.pid) || {}
    const aberto = () => reg().waitingFor === 'dialog open'
    const ligado = () => !!reg().bridgeSessionId
    const talvez = () => aberto() || (reg().status === 'busy' && ligado() === !!desliga)
    await this.comando('/remote-control')
    await this.ate(() => aberto() || ligado() === !desliga, 8000)
    for (let n = 0; n < 5 && talvez(); n++) {
      await espera(300)
      if (talvez()) this.term.sendText(desliga ? '\x1b[A\x1b[A\r' : '\r', false)
      await this.ate(() => !talvez(), 1200)
    }
    const foi = await this.ate(() => ligado() === !desliga, 15000)
    if (!foi) this.mostraTerminal()
    return foi
  }

  pede() {
    if (this.status !== 'waiting' || !this.reg || this.voltando || this.telaAberta) return null
    const p = consumo(this.sid, this.cfg).ajudantes ? [] : [...this.leitor.pend.values()]
    for (const t of ['plano', 'pergunta', 'permissao']) {
      const r = PEDE[t].le(this, p)
      if (r !== undefined) return r
    }
    return Date.now() - this.esperaDesde > 2000 && !this.parouNoLimite() ? { tipo: 'terminal' } : null
  }

  ultima() {
    const it = this.leitor.itens
    for (let i = it.length - 1; i >= 0; i--) {
      if (it[i].parou) return null
      if (['fala', 'erro', 'voce', 'passo'].includes(it[i].k)) return it[i]
    }
    return undefined
  }

  cortada() {
    const u = this.ultima()
    return !!u && ['voce', 'passo'].includes(u.k) && !this.leitor.itens.some(i => i.k === 'fim' && i.n > u.n)
  }

  parouNoLimite() {
    const u = this.ultima()
    const b = u && u.k === 'erro' && barreira(u.txt, u.t)
    return b ? { ...b, n: u.n, disse: u.t } : null
  }

  barrado() {
    const b = this.parouNoLimite()
    if (!b) return null
    const volta = b.volta * 1000
    const sozinho = !!this.pid && !this.velha && ['cinco', 'semana'].includes(b.tipo) && volta > Date.now() && volta - b.disse < SOZINHO_MS && !(this.reg && this.reg.bridgeSessionId) && padrao(this.cfg).segue
    const o = this.status !== 'fora' && !!this.leitor.arq && limites.outra(this.cfg)
    return { n: b.n, tipo: b.tipo, modelo: b.modelo, volta: b.volta, voltou: !!volta && volta <= Date.now(), sozinho, agenda: !!this.agenda, outra: o ? { nome: o.nome, pct: o.pct } : null }
  }

  cumpre() {
    const b = this.parouNoLimite()
    if (!b || b.n !== this.agenda.n) this.agenda = undefined
    else if (Date.now() >= this.agenda.quando) {
      this.agenda = undefined
      this.manda(SEGUE)
    }
  }

  async mudaConta() {
    const o = this.parouNoLimite() && this.status !== 'fora' && !this.pendentes && limites.outra(this.cfg)
    const de = this.leitor.arq
    if (!o || !de) return
    const { modelo, esforco, modo, contexto, ultra } = this.ajuste()
    const r = this.pid && registro(this.cfg, this.pid)
    if (r && !(await this.tira(r))) return void vscode.window.showErrorMessage('CRAUDE: não consegui encerrar a conversa nesta conta. Tente de novo.')
    Object.assign(this, { term: undefined, pid: undefined, status: 'parada', mandou: 0, agenda: undefined })
    const sid = crypto.randomUUID()
    await ctx.globalState.update('mudadas', [...mudadas(), sid].slice(-300))
    const c = abre({ cfg: o.cfg, cwd: this.cwd, sid, de, escolha: { modelo, esforco, modo, contexto, ultra: ultra ? 'on' : undefined } })
    c.manda(SEGUE)
    this.panel.dispose()
  }

  fria() {
    const l = this.leitor
    if (!['idle', 'parada'].includes(this.status) || !(l.ctx >= GRANDE) || !l.guarda || !l.respondeuEm) return ''
    const min = (Date.now() - l.respondeuEm) / 60000
    if (min * 60 <= l.guarda) return ''
    return min < 60 ? `${Math.max(5, Math.floor(min / 10) * 10)} min` : min < 2880 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} dias`
  }

  tudo(extra) {
    this.ultimo = JSON.stringify(this.info())
    this.posta({ t: 'tudo', itens: this.leitor.itens, info: this.info(), ...extra })
    this.gasto = undefined
    this.mede()
    this.titulo()
  }

  titulo() {
    const u = this.ultima()
    const novo = u && u.n > (this.visto === undefined ? -1 : this.visto) && !this.panel.active
    const s = this.status === 'waiting' ? 'pede' : this.status === 'busy' || this.status === 'abrindo' ? 'busy'
      : !u ? '' : u.k === 'erro' ? 'erro' : u.k === 'fala' && novo ? (pergunta(u.txt) ? 'pede' : 'pronta') : ''
    const onde = projeto.deFora(this.cwd) ? `Pasta ${projeto.nome(this.cwd)}` : ''
    const acao = s === 'busy' ? acaoDe(this.leitor.itens) : ''
    if (s !== this.sinal || acao !== this.acaoAgora) (this.sinal = s), (this.acaoAgora = acao), this.desenha(), setTimeout(mudou)
    const t = (this.info().nome || 'Nova conversa') + (onde && '\u2003\n' + onde)
    if (this.panel.title !== t) this.panel.title = t
  }

  mudouVista() {
    const ultimo = this.leitor.itens.length ? this.leitor.itens[this.leitor.itens.length - 1].n : undefined
    if (this.olhando && !this.panel.active) this.visto = ultimo
    this.olhando = this.panel.active
    this.titulo()
    if (this.panel.visible) this.gira()
  }

  gira() {
    clearTimeout(this.relogio)
    if (this.fechada) return
    try {
      this.passo()
    } catch (e) {
      console.error('craude', e)
    }
    this.relogio = setTimeout(() => this.gira(), !this.panel.visible ? ESCONDIDO_MS : this.calma() ? CALMO_MS : VISIVEL_MS)
  }

  calma() {
    const alvos = this.pid && this.leitor.arq ? [this.leitor.arq, path.join(this.cfg, 'sessions', this.pid + '.json')] : []
    if (String(alvos) !== this.alvos || (this.olhos || []).some(o => o && !o.vale())) {
      for (const o of this.olhos || []) if (o) o.para()
      this.alvos = String(alvos)
      this.olhos = alvos.map(a => olho.olha(path.dirname(a), path.basename(a), () => this.acorda()))
    }
    return alvos.length > 0 && this.olhos.every(Boolean) && !['abrindo', 'waiting'].includes(this.status) && !this.mandou && !this.pendentes && !this.ligando && !this.aplicando && !Object.keys(this.quer).length
  }

  acorda() {
    if (this.acordando || this.fechada || !this.panel.visible) return
    this.acordando = setTimeout(() => ((this.acordando = 0), this.gira()), JUNTA_MS)
  }

  cegueira(novos) {
    if (novos.some(i => i.k !== 'voce')) this.cego = this.ouve = undefined
    const o = this.ouve
    if (!o) return
    if (this.status === 'busy') Object.assign(o, { foi: true, parou: 0 })
    else if (o.foi && this.status === 'idle') {
      o.parou = o.parou || Date.now()
      if (Date.now() - o.parou > SEM_LER_MS) {
        this.cego = true
        this.ouve = undefined
      }
    }
  }

  anota() {
    if (!this.casca || this.adotado) return
    const { arqPerg, lidoPerm, vistoPerm, nasceuUltra, ultraDito, nasceuLeve, nasceuTudo, nasceuModo, nasceuGemini, retomou, v, velha, mostrou, bilhete } = this
    lembra({ pid: this.casca, cfg: this.cfg, sid: this.sid, lista: this.lista, xis: !!this.fechada && !this.largada, de: { arqPerg, lidoPerm, vistoPerm, nasceuUltra, ultraDito, nasceuLeve, nasceuTudo, nasceuModo, nasceuGemini, retomou, v, velha, mostrou, bilhete } })
    if (this.fechada && !this.largada) olhaXis()
  }

  nossa() {
    Object.assign(this, { adotado: false, mostrou: false, lista: true })
    this.term.processId.then(p => ((this.casca = p), this.anota()))
  }

  contaGemini() {
    const txt = limites.ajudaFora ? limites.ajudaFora(this.cwd) : ''
    const nasceu = this.retomou === this.sid ? '' : this.nasceuGemini === true ? 'G' : this.nasceuGemini || ''
    const dito = sabemGemini().find(x => x.split(' ')[0] === this.sid)
    const sabe = dito ? dito.split(' ')[1] || 'G' : nasceu
    const tem = ajudas.quais(txt), nao = limites.ajudaNao ? limites.ajudaNao(this.cwd) : ''
    const tirou = [...sabe].filter(q => nao.includes(q)).join('')
    if (tirou || [...tem].some(q => !sabe.includes(q))) {
      if (!CANCELA.comGancho(this.pid)) return
      try {
        CANCELA.diga(this.sid, 'gemini', [txt, ajudas.chega(nao)].filter(Boolean).join('\n'))
      } catch (e) {
        return console.error('craude', e)
      }
    }
    const fica = [...new Set(sabe + tem)].filter(q => q !== '-' && !nao.includes(q)).join('') || '-'
    if (dito ? fica === sabe : !(sabe + tem)) return
    if (ctx.globalState) ctx.globalState.update('gemini', [...sabemGemini().filter(x => x.split(' ')[0] !== this.sid), `${this.sid} ${fica}`].slice(-300))
  }

  async adota(term, pid, f) {
    if (f) await ouve()
    if (this.term || this.fechada) return
    esperam.delete(term)
    Object.assign(this, { term, pid, solta: false, chega: false, viu: 0, fechou: '', adotou: true, sobra: LINHA, mostrou: !f, adotado: !f, ...(f ? { casca: f.pid, lista: true, ...f.de } : {}), ...(pid ? {} : { status: 'abrindo', ligou: Date.now() }) })
    if (pid) this.rasga()
    orfaos = orfaos.filter(x => x !== f)
    if (!f && nasceuAqui(term)) this.nossa()
    this.anota()
    this.gira()
  }

  passo() {
    if (this.largada) return
    if (!this.pid && this.term) this.acha()
    if (this.pid) {
      const r = registro(this.cfg, this.pid)
      if (r) {
        this.reg = r
        const s = ESTADOS.includes(r.status) ? r.status : r.status ? 'busy' : 'idle'
        if (s === 'waiting' && this.status !== s) this.esperaDesde = this.adotou ? r.statusUpdatedAt || gravou(this.cfg, this.pid) : Date.now()
        this.adotou = false
        if (s !== 'waiting' && this.status === 'waiting') this.lidoPerm = this.vistoPerm, PEDE.pergunta.solta(this), this.anota()
        this.status = s
        if (r.sessionId && r.sessionId !== this.sid) return this.trocaSid(r.sessionId)
      }
    } else if (!this.term && !this.ligando && !this.aplicando) {
      if (Date.now() - (this.viu || 0) > VIVO_MS) {
        this.viu = Date.now()
        let r = vivoDe(this.cfg, this.sid)
        if (r && r.pid === this.morre) r = undefined
        this.foraDesde = r && r.startedAt
        this.foraFaz = r && r.status
        this.solta = orfao(r)
        this.chega = volta(this.sid, r)
        this.meia = !r && !this.meia && !!comecando(this.sid)
        this.status = r && !(this.solta && ocioso(this.cfg, r, true)) ? 'fora' : this.chega && !r ? 'abrindo' : 'parada'
      }
    }
    if (this.plano && this.status !== 'waiting') PEDE.plano.solta(this)
    const novos = this.pronto || this.fila.minhas.length ? this.leitor.novos() : []
    this.confereFila()
    if (this.status !== 'busy' && AINDA.test(this.leitor.recado)) this.leitor.recado = ''
    if (this.leitor.janela) this.limita(this.leitor.janela)
    if (this.pid && !WIN) this.seguraResumo()
    if (this.tamanhoDeve) comandos.cobra(this)
    if (this.mandou && (this.status === 'busy' || novos.length)) this.mandou = 0
    this.estreia = !!this.term && this.status === 'abrindo' && !this.pid && Date.now() - this.ligou > ESTREIA_MS && estreia(this.cfg)
    this.trava = this.estreia || (this.status === 'abrindo' && !this.pid && Date.now() - this.ligou > SEM_REGISTRO_MS) || (!!this.mandou && Date.now() - this.mandou > SEM_ECO_MS)
    this.cegueira(novos)
    if (this.fixo && !Object.keys(this.quer).length && !this.aplicando && this.leitor.respondeu !== this.fixoEm) this.fixo = undefined
    this.aplica()
    if (this.agenda) this.cumpre()
    if (this.nasceuLeve && this.status === 'idle') this.gaveta()
    repo.passo(this, trabalham)
    if (!this.pronto || this.fechada) return
    if (this.leitor.refez) {
      this.leitor.refez = false
      if (this.panel.visible) return this.tudo()
    }
    if (this.panel.visible) this.mede()
    const info = JSON.stringify(this.info())
    if (novos.length || info !== this.ultimo) {
      this.ultimo = info
      if (this.panel.visible) this.posta({ t: 'mais', itens: novos, info: this.info() })
      this.titulo()
    }
    palpite.olha(this, { quer: opcao('suggestions') !== false, comoAbrir, cfg: this.cfg === BASE ? undefined : this.cfg })
  }

  acha() {
    const c = this.casca && registro(this.cfg, this.casca)
    const r = (mesmo(c) && c) || vivoDe(this.cfg, this.sid)
    if (!r) return
    this.pid = r.pid
    this.achou = Date.now()
    this.soltaReserva()
    this.rasga()
  }

  rasga() {
    if (this.bilhete) fs.rm(this.bilhete, { force: true }, () => {})
    this.bilhete = ''
  }

  trocaSid(sid) {
    if (this.contexto()) limites.grava(sid, this.contexto())
    this.nasceuUltra = this.ultra()
    fs.rmSync(arqFila(this.sid), { force: true })
    this.filaDita = ''
    this.sid = sid
    this.anota()
    this.leitor = new Leitor(this.cfg, this.cwd, sid)
    this.custo = undefined
    this.visto = undefined
    this.fila.minhas = this.fila.minhas.filter(m => !m.t)
    this.fila.resumo = this.mandou = 0
    this.trava = false
    this.ouve = this.cego = undefined
    this.leitor.abre()
    if (this.pronto) this.tudo({ outra: true })
  }

  async recebe(m) {
    if (m.tipo === 'pronto') {
      if (!this.pronto && !this.leitor.arq) this.pega()
      this.leitor.novos()
      this.confereFila()
      const digitada = this.fila.minhas.find(m => !m.indo && this.fila.mudo(m))
      if (digitada) {
        const sabe = this.leitor.alcanca(digitada.t)
        this.confereFila()
        if (!sabe && this.fila.mudo(digitada)) {
          this.leitor.recado = 'Não sei se o Claude leu sua última mensagem. O texto voltou para a caixa.'
          for (const m of this.fila.minhas.filter(m => !m.indo && (m.desde || this.fila.mudo(m)))) this.volta(m)
        }
      }
      this.pronto = true
      this.tudo(this.voltou && { volta: true })
      this.voltou = false
      for (const m of this.fila.minhas.filter(m => !m.indo && this.fila.mudo(m))) this.retoma(m)
      for (const m of this.fila.minhas.filter(m => m.desde && !m.t && !m.indo)) {
        m.indo = true
        if (Date.now() - m.desde > VELHA_MS && !this.term && !comecando(this.sid) && !vivoDe(this.cfg, this.sid)) this.volta(m)
        else espera(1500).then(() => this.fila.minhas.includes(m) && !m.t && !m.cli && (this.fechada ? this.volta(m) : this.leva(m))).catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message))
      }
      for (const txt of (this.voltas || []).splice(0)) this.posta({ t: 'volta', txt })
      palpite.volta(this)
      this.guardaFila()
    } else if (m.tipo === 'manda') await this.mandaDaqui(m.txt, m.id)
    else if (m.tipo === 'escolhe') await this.escolhe(m)
    else if (m.tipo === 'cancela') await this.cancela(m.id)
    else if (m.tipo === 'para') await this.para()
    else if (m.tipo === 'terminal') this.mostraTerminal(true)
    else if (m.tipo === 'corta') await vscode.commands.executeCommand('craude.corta', m.id)
    else if (m.tipo === 'assume') await this.assume()
    else if (m.tipo === 'nova') await vscode.commands.executeCommand('craude.nova', this.cwd)
    else if (m.tipo === 'pastas' || m.tipo === 'pasta') (await projeto.recebe(this, m, vscode, { abre, deixa })) && mudou()
    else if (m.tipo === 'repo') await repo.escolhe(this, m.op, trabalham)
    else if (m.tipo === 'conta') await this.mudaConta()
    else if (m.tipo === 'entra') await vscode.commands.executeCommand('craude.entrar', this.cfg)
    else if (m.tipo === 'segue') await this.manda(SEGUE)
    else if (m.tipo === 'agenda') {
      const b = this.parouNoLimite()
      this.agenda = !this.agenda && b && b.volta ? { n: b.n, quando: b.volta * 1000 + 60000 } : undefined
      this.passo()
    }
    else if (m.tipo === 'responde') await this.responde(m)
    else if (m.tipo === 'voltar' && !this.voltando) {
      this.voltando = true
      await voltar.volta(this, m, cli).finally(() => ((this.voltando = false), this.passo(), this.posta({ t: 'voltou' })))
    } else if (m.tipo === 'troca') this.troca(m)
    else if (m.tipo === 'calaAviso') await vscode.commands.executeCommand('craude.calaAviso')
    else if (m.tipo === 'voz') await vscode.commands.executeCommand('craude.voz')
    else if (m.tipo === 'dita') this.posta({ t: 'dita', ok: await ps1('voz.ps1', [], vscode.env.remoteName === 'wsl') })
    else if (m.tipo === 'celular') await this.celular(m.desliga)
    else if (m.tipo === 'link') {
      if (m.copia) await vscode.env.clipboard.writeText(this.linkCelular())
      else await vscode.env.openExternal(vscode.Uri.parse(this.linkCelular()))
    } else if (m.tipo === 'modelos') this.posta({ t: 'modelos', ...modelos(this.cfg, opcao('hiddenModels') || []) })
    else if (m.tipo === 'anexa') await this.anexa()
    else if (m.tipo === 'cita') this.cita()
    else if (m.tipo === 'digita') await comandos.responde(this, m, vscode)
    else if (m.tipo === 'antes') {
      this.leitor.anteriores()
      this.tudo({ antes: true })
    } else if (m.tipo === 'imagem') {
      fs.mkdirSync(IMAGENS, { recursive: true })
      const f = path.join(IMAGENS, `${Date.now()}.${m.mime === 'image/jpeg' ? 'jpg' : m.mime.split('/')[1].replace(/\W.*/, '')}`)
      fs.writeFileSync(f, Buffer.from(m.b64, 'base64'))
      this.posta({ t: 'cola', arq: f, uri: String(this.panel.webview.asWebviewUri(vscode.Uri.file(f))) })
    } else if (m.tipo === 'pensou') this.posta({ t: 'pensou', de: m.de, lista: this.leitor.pensou.filter(x => x.n > m.de && !(x.n >= m.ate)).slice(-40) })
    else if (m.tipo === 'ver') {
      const w = this.panel.webview
      const uri = v => (v.tipo === 'img' ? { ...v, uri: String(w.asWebviewUri(vscode.Uri.file(v.arq)).with({ query: v.v ? 'v=' + v.v : '' })) } : v)
      const v = m.passo && doPasso(this.leitor.itens, m.passo, this.cwd, os.homedir())
      if (v) w.postMessage({ t: 'previa', passo: m.passo, v: uri(v) })
      else if (!m.passo) w.postMessage({ t: 'vistas', n: m.n, lista: acharVistas(m.refs, this.cwd, os.homedir()).map(uri) })
    } else if (m.tipo === 'abre') {
      if (m.link === 'existe') this.posta({ t: 'links', refs: m.refs, tem: await require('./links').existem(m.refs, this.cwd) })
      else if (m.link) await require('./links').abre(m, this.cwd, abreFora)
      else if (/\.(md|txt|csv)$/i.test(m.arq)) await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(m.arq), { viewColumn: vscode.ViewColumn.Beside })
      else abreFora(m.arq)
    } else if (m.tipo === 'html') {
      this.posta({ t: 'html', arq: m.arq, txt: pagina(m.arq) })
    } else if (m.tipo === 'arquivo') {
      const [, arq, lin] = decodeURIComponent(m.arq).match(/^(.*?)(?:(?:#L|:)(\d+).*)?$/)
      const n = Math.max(0, Number(lin || 1) - 1)
      const alvo = path.resolve(this.cwd, arq.replace(/^~(?=\/)/, os.homedir()))
      await vscode.commands.executeCommand('vscode.open', vscode.Uri.file(alvo), { viewColumn: vscode.ViewColumn.Beside, selection: new vscode.Range(n, 0, n, 0) })
    }
  }

  async para() {
    if (!this.term) return
    const l = this.leitor, u = l.itens.at(-1), { ultimoTxt } = this, fazia = this.status === 'busy'
    const livre = fazia && !this.pendentes && !this.fila.resumo && !this.fila.minhas.length && !this.fila.esperando(l.espera, this.naFila().desde).length
    const quieto = u && (u.k === 'fim' || u.parou || u.aoFundo || AINDA.test(l.recado))
    const antes = this.fila.minhas.filter(m => m.t && !comando(m.txt))
    for (const m of antes) if (this.fila.noAr(m)) m.para = true
    let era = antes.some(m => m.para) ? { n: u ? u.n : -1 } : u || {}
    this.term.sendText('\x1b', false)
    this.mandou = 0
    this.ouve = undefined
    this.sobra = Math.max(this.sobra || 0, apaga([this.ultimoTxt || '']))
    await espera(1500)
    const olha = () => {
      this.passo()
      const x = l.itens.at(-1) || {}
      if (!era.uuid && x.uuid && x.n > (era.n ?? -1) && ultimoTxt === this.ultimoTxt) era = x
      return !this.term || l !== this.leitor || (era.uuid && x !== era) || ((this.status !== 'busy' || this.ajudantes || !era.uuid) && !this.pendentes && !this.fila.minhas.some(m => this.fila.noAr(m)))
    }
    if (fazia) await this.ate(olha, SEM_ECO_MS)
    const sobrou = () => (this.passo(), antes.filter(m => this.fila.minhas.includes(m) && this.fila.noAr(m)))
    await this.ate(() => !sobrou().length, SEM_ECO_MS)
    for (const m of sobrou()) this.volta(m)
    const x = l.itens.at(-1) || {}
    const so = this.status !== 'busy' && x.uuid && x.uuid === era.uuid && !this.fila.minhas.some(m => m.t) && !this.fila.esperando(l.espera, this.naFila().desde).length
    if (fazia && l === this.leitor) {
      const sai = so ? x : era.uuid && !l.itens.some(i => i.uuid === era.uuid) && era
      if (so) l.voltaPara(x.uuid, this.pid)
      if (sai && sai.uuid !== this.parada) this.parada = sai.uuid, this.volta({ txt: sai.txt.replace(/\[Image #\d+\]\s*/g, '') })
    }
    this.passo()
    const segue = () => !!this.term && this.leitor === l && this.status === 'busy'
    if (!livre || !segue() || this.pendentes || ultimoTxt !== this.ultimoTxt) return
    if (quieto && l.itens.at(-1) === u) await this.paraAjudantes(segue)
    else if (this.ajudantes) l.recado = this.ajudantes > 1 ? `${this.ajudantes} ajudantes ainda trabalham. Aperte Parar de novo para parar todos.` : '1 ajudante ainda trabalha. Aperte Parar de novo para parar também.'
    this.passo()
  }

  async paraAjudantes(segue) {
    const l = this.leitor, u = l.itens.at(-1)
    for (let n = 0; n < 2 && segue() && !this.pedindo(); n++) this.term.sendText('\x18\x0b', false), await espera(300)
    const parou = await this.ate(() => (this.passo(), !segue() || l.itens.at(-1) !== u), PRAZO.para)
    l.recado = parou ? '' : 'O Claude ainda não parou. Tente de novo ou veja no terminal.'
  }

  responde(m) {
    this.passo()
    const p = this.pede()
    if (!p || !p.id || p.id !== m.id || !this.term) return void (m.txt && this.devolve({ txt: m.txt }))
    return PEDE[p.tipo].responde(this, p, m)
  }

  mostraTerminal(pediu) {
    if (!this.term) return
    this.mostrou = true
    this.anota()
    this.term.show(false, !!pediu)
    marcaTerminal()
  }

  linkCelular() {
    return 'https://claude.ai/code/' + encodeURIComponent((this.reg && this.reg.bridgeSessionId) || '')
  }

  async anexa() {
    const l = await vscode.window.showOpenDialog({ canSelectMany: true, openLabel: 'Anexar', defaultUri: vscode.Uri.file(this.cwd) })
    for (const { fsPath: arq } of l || []) this.anexou(arq)
  }

  anexou(arq) {
    const img = /\.(png|jpe?g|gif|webp)$/i.test(arq)
    this.posta({ t: 'cola', arq, nome: path.basename(arq), uri: img ? String(this.panel.webview.asWebviewUri(vscode.Uri.file(arq))) : '' })
  }

  cita() {
    const q = vscode.window.createQuickPick()
    q.placeholder = 'Digite o nome do arquivo que o Claude deve olhar'
    const raiz = this.cwd + path.sep
    const abas = vscode.window.tabGroups.all.flatMap(g => g.tabs).map(t => t.input && t.input.uri && t.input.uri.fsPath).filter(a => a && a.startsWith(raiz)).map(a => path.relative(this.cwd, a))
    const exe = arquivos.rg(vscode.env.appRoot)
    const lento = v => vscode.workspace.findFiles(new vscode.RelativePattern(this.cwd, arquivos.padrao(v)), `**/{${arquivos.FORA}}/**`, 200).then(l => arquivos.ordena(l.map(u => path.relative(this.cwd, u.fsPath)), v))
    let vez = 0
    let corre
    const busca = async () => {
      const n = ++vez
      const v = q.value.trim()
      if (corre) corre.para()
      q.busy = true
      await espera(v ? 150 : 0)
      if (n !== vez) return
      corre = exe && arquivos.procura(exe, this.cwd, v)
      const nomes = await (corre ? corre.fim : lento(v))
      if (n !== vez) return
      q.items = [...new Set(v ? nomes : [...abas, ...nomes])].slice(0, 60).map(a => ({ label: path.basename(a), description: a, alwaysShow: true }))
      q.busy = false
    }
    q.onDidChangeValue(busca)
    q.onDidAccept(() => {
      const s = q.selectedItems[0]
      if (s) this.posta({ t: 'poe', txt: comandos.arroba(s.description) })
      q.hide()
    })
    q.onDidHide(() => (vez++, corre && corre.para(), q.dispose()))
    q.show()
    busca()
  }

  manda(txt, id = crypto.randomUUID()) {
    if (tamanho(txt) === null) {
      this.leitor.recado = RUIM
      return this.volta({ txt }), this.passo()
    }
    if (this.leitor.recado === RUIM) this.leitor.recado = ''
    const m = this.fila.poe(txt, id)
    this.guardaFila()
    m.ocupado = this.status === 'busy'
    return this.leva(m)
  }

  leva(m) {
    const lote = this.lote
    return this.naVez(async () => {
      if (this.fila.minhas.includes(m) && (lote !== this.lote || !(await this.tenta(m)))) this.devolve(m)
    })
  }

  async tenta(m) {
    try {
      const foi = await this.entrega(m)
      if (!foi && !m.t && this.pedindo()) this.leitor.recado = `${registro(this.cfg, this.pid).waitingFor === 'dialog open' ? 'Uma tela do Claude está aberta' : 'O Claude está esperando uma resposta'}. O texto voltou para a caixa.`
      return foi
    } catch (e) {
      console.error('craude', e)
      if (m.t) return this.firma(m)
      this.leitor.recado = `${e.code === 'ENOSPC' ? 'O computador está sem espaço' : 'Não consegui enviar'}. O texto voltou para a caixa.`
      return false
    }
  }

  noLugar(faz) {
    const lote = this.lote
    return this.naVez(async () => { if (lote === this.lote) await this.entrega({ txt: '' }, faz) })
  }

  naVez(faz) {
    this.pendentes = (this.pendentes || 0) + 1
    const vez = (this.vez || Promise.resolve()).then(async () => {
      try {
        await faz()
      } finally {
        this.digita = false
        this.pendentes--
        if (this.fechada && !this.pendentes) saindo.delete(this), this.guardaTerminal()
      }
    })
    this.vez = vez.catch(() => {})
    return vez
  }

  devolve(m) {
    this.lote = (this.lote || 0) + 1
    if (!m.id || this.fila.minhas.includes(m)) this.volta(m)
  }

  retoma(m) {
    m.indo = true
    return this.naVez(async () => {
      const da = () => !this.fila.mudo(m) || this.fechada || (this.term && this.pid)
      await this.ate(da, VOLTA_MS)
      while (!da() && (this.term ? Date.now() - this.ligou < ABRE_MS : this.status !== 'fora' || this.solta)) await espera(250)
      if (!this.fila.mudo(m)) return
      if (this.term && this.pid && !this.fechada && (await (m.para ? this.ate(() => (this.passo(), !this.fila.mudo(m)), PRAZO.olha[0]) : this.firma(m)))) return
      this.devolve(m)
    }).catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message))
  }

  volta(m) {
    const { txt } = m
    this.fila.tira(m)
    if (this.fechada) this.largada || naoFoi(txt)
    else if (this.pronto && this.panel.visible) this.posta({ t: 'volta', txt })
    else (this.voltas = this.voltas || []).push(txt)
    this.guardaFila()
  }

  naFila() {
    const desde = this.pid ? (this.reg && this.reg.startedAt) || 0 : this.status === 'fora' ? this.foraDesde || 0 : Infinity
    return { desde, status: this.status, solta: this.status === 'fora' && !!this.solta, pode: this.status === 'busy' && !!this.term && !!this.pid && !this.cancelando && !this.aplicando && !this.naFrente() }
  }

  naFrente() {
    if (this.term && this.term.aVista) return this.term.aVista(60)
    return !!this.term && !!this.mostrou && vscode.window.activeTerminal === this.term
  }

  guardaFila(janela = process.pid) {
    if (this.largada) return
    const l = [...this.fila.minhas.map(({ id, txt, t, em, desde, ocupado, deNovo, para, calada }) => ({ id, txt, t, em: desde || em, ocupado, deNovo, para, calada })), ...(this.voltas || []).map(txt => ({ txt, caixa: true }))]
    const { resumo } = this.fila
    const s = l.length ? JSON.stringify([l, resumo]) : ''
    if (s === (this.filaDita || '') && (janela || !s)) return
    this.filaDita = s
    try {
      if (!s) return fs.rmSync(arqFila(this.sid), { force: true })
      fs.mkdirSync(pastaAjuste(), { recursive: true })
      fs.writeFileSync(arqFila(this.sid), JSON.stringify({ janela, procStart: campo(process.pid, 19), fila: l, resumo }), { mode: 0o600 })
    } catch (e) {
      console.error('craude', e)
    }
  }

  pega() {
    const { fila, resumo, gravada } = filaDeAntes(this.sid)
    if (!fila.length) return
    this.filaDita = '?'
    this.fila.resumo = resumo || 0
    for (const { id, txt, t, em, caixa, ...m } of fila) caixa ? (this.voltas = this.voltas || []).push(txt) : Object.assign(this.fila.poe(txt, id), m, t ? { t, olha: true } : { desde: em || gravada })
  }

  confereFila() {
    this.olhaFila()
    this.guardaFila()
  }

  olhaFila() {
    const tinha = this.fila.minhas.length
    this.fila.confere(this.leitor.espera, this.status)
    if (this.fila.semResumo) this.fila.semResumo = false, this.leitor.recado = 'O resumo parou no meio. A conversa continua inteira.'
    if (!this.cancelando) for (const m of this.fila.minhas.filter(m => m.fora)) {
      if (m.fora === 'mudo') this.leitor.recado = SUMIU, this.sobra = Math.max(this.sobra || 0, apaga([m.txt, m.txt]))
      this.volta(m)
    }
    if (this.fila.minhas.length < tinha && !this.fila.minhas.some(m => m.t && !m.cli)) this.mandou = 0
    if (!this.pronto || this.pid || this.term || this.status !== 'parada' || this.chega || this.meia || this.ligando || this.aplicando) return
    let voltou
    for (const m of [...this.fila.minhas]) {
      const dela = m.t || m.cli
      if (dela && comando(m.txt) && !comandos.meu(m.txt, this.cfg, this.cwd)) this.fila.tira(m)
      else if (dela || (voltou && m.desde)) this.volta(m), voltou = true
    }
  }

  async cancela(id) {
    const m = this.fila.minhas.find(x => x.id === id)
    if (!m || this.cancelando) return
    if (!m.t) return (this.solta || this.fila.segura()) && (this.volta(m), this.passo())
    this.cancelando = true
    await this.naVez(async () => {
      while (this.aplicando) await this.aplicando
      this.digita = true
      this.passo()
      const e = this.leitor.espera
      const vao = this.status === 'busy' && this.term && !this.pedindo() ? this.fila.sai(m, e, this.naFila().desde) : []
      if (vao.length) {
        for (const x of vao) x.volta = true
        this.term.sendText('\x1b[A', false)
        await this.ate(() => (this.passo(), vao.every(x => x.fora || !this.fila.minhas.includes(x)) || this.pedindo()), 2500)
        const sairam = vao.filter(x => x.fora)
        for (const x of sairam) x.fora = false
        if (!sairam.length && this.pedindo()) this.term.sendText('\x1b[B', false)
        else this.sobra = Math.max(this.sobra || 0, apaga([...sairam.map(x => x.txt), this.ultimoTxt || '']))
        if (!this.pedindo()) await this.limpaLinha()
        for (const x of sairam) x.ocupado = true
        if (sairam.includes(m)) this.volta(m)
        for (const x of sairam) {
          if (x === m) continue
          while (this.term && !this.fechada && this.pedindo()) await espera(500)
          if (!(await this.tenta(x))) this.devolve(x)
        }
        if (sairam.includes(m)) return
      }
      vscode.window.showInformationMessage(m.cli ? 'O Claude ainda não soltou essa mensagem. Se ela sair da fila, o texto volta para a caixa.' : 'O Claude já leu essa mensagem: não dá mais para cancelar.')
    }).finally(() => {
      this.cancelando = false
      this.passo()
    })
  }

  pedindo() {
    return (registro(this.cfg, this.pid) || {}).status === 'waiting'
  }

  async limpaLinha() {
    if (!this.sobra) return
    this.term.sendText('\x15'.repeat(this.sobra), false)
    this.sobra = 0
    await espera(150)
  }

  async tira(r) {
    encerra(r)
    return this.ate(() => !mesmo(r), 6000)
  }

  async assume() {
    const r = vivoDe(this.cfg, this.sid)
    const faz = r && !ocioso(this.cfg, r)
    const n = this.ajudantes || 0
    const perde = `${faz && ['busy', 'waiting'].includes(r.status) ? 'O pedido em andamento' : 'O que roda ao fundo'}${n ? ` e ${n > 1 ? `${n} ajudantes param` : '1 ajudante param'}` : ' para'} agora, e o que não terminou se perde.`
    if (faz && (await vscode.window.showWarningMessage(orfao(r) ? 'Parar o trabalho de antes?' : 'Essa conversa está trabalhando no outro lugar.', { modal: true, detail: perde + (r.status !== 'idle' ? ' O Claude daqui segue de onde parou.' : '') }, 'Continuar aqui')) !== 'Continuar aqui') return
    this.cortou = !!faz && (registro(this.cfg, r.pid) || {}).status !== 'idle'
    this.morre = r && r.pid
    if (r && !(await this.tira(r))) return void ((this.cortou = this.morre = false), vscode.window.showErrorMessage('CRAUDE: não consegui encerrar a outra. Feche a conversa lá e tente de novo.'))
    this.viu = 0
    this.passo()
    if (this.cortou && !this.fila.minhas.some(m => !m.t && !comando(m.txt))) await this.manda(SEGUE)
  }

  async entrega(m, faz) {
    while (this.aplicando) await this.aplicando
    if (this.ligando) await this.ligando
    if (!this.term) await this.ate(() => this.term || this.fechada || !volta(this.sid, vivoDe(this.cfg, this.sid)), VOLTA_MS)
    const deOutra = () => { const x = !this.term && !this.fechada && vivoDe(this.cfg, this.sid); return !!dela(x) && emOutra().has(x.pid) }
    await this.ate(() => !deOutra(), PRAZO.outra)
    if (!this.term && this.fechada) return false
    let r, f
    for (;;) {
      while (!this.term && (r = vivoDe(this.cfg, this.sid)) && orfao(r) && !ocioso(this.cfg, r, true)) {
        Object.assign(this, { solta: true, chega: false, status: 'fora', foraFaz: r.status })
        versao(...comoAbrir(['--version']), { ...process.env, ...(opcao('environment') || {}) })
        for (let n = 0; n < 4 && (registro(this.cfg, r.pid) || {}).status === r.status; n++) await espera(250)
        if (!this.term && this.fechada) return false
        if (!faz && !this.fila.minhas.includes(m)) return true
      }
      f = !this.term && !r && comecando(this.sid)
      if (this.term || r || !(f || this.status === 'fora')) break
      if (!(await this.ate(() => this.term || this.fechada || vivoDe(this.cfg, this.sid) || (f && !vivo(f.pid)), f && WIN ? ABRE_MS : 600))) break
      if (!this.term && this.fechada) return false
    }
    if (!this.term) {
      if (f && !WIN && comeca(f) && !emOutra().has(f.pid)) process.kill(f.pid)
      if (f && !WIN && !(await this.ate(() => !vivo(f.pid), 6000))) return false
      if (r && !((orfao(r) || r.pid === this.morre) && (await this.tira(r)))) {
        this.status = 'fora'
        return false
      }
      Object.assign(this, { viu: 0, meia: true })
      this.passo()
      if (!faz && !this.fila.minhas.includes(m)) return true
      await this.liga([this.leitor.arq ? '--resume' : '--session-id', this.sid])
      if (!this.term) return false
    }
    let ate = Date.now() + ABRE_MS
    while (this.term && !this.pid && Date.now() < ate) {
      if (!this.fechada && estreia(this.cfg)) ate = Date.now() + ABRE_MS
      this.acha()
      if (!this.pid) await espera(200)
      while (this.aplicando) await this.aplicando
    }
    if (!this.term || !this.pid) {
      this.trava = true
      this.mostraTerminal()
      return false
    }
    const inteira = !faz && this.nasceuLeve && economia.pedeTudo(m.txt)
    if (inteira) this.passo()
    if (inteira && !['busy', 'waiting'].includes(this.status)) {
      this.troca({ tudo: 'on' })
      if (this.status === 'shell') this.diz('As ferramentas voltam quando terminar o que ainda roda ao fundo.')
    }
    if (this.status === 'abrindo' && Object.keys(this.quer).length) await espera(700)
    const cabe = () => this.status !== 'busy' && (this.status !== 'shell' || this.naHora())
    for (;;) {
      while (this.aplicando) await this.aplicando
      if (!Object.keys(this.quer).length || !cabe() || !(await this.ate(() => (this.passo(), this.aplicando || !cabe()), 3000))) break
    }
    if (!this.term || !this.pid) return false
    const ocupado = () => this.trabalha() || (inteira && this.status === 'busy')
    if (!faz && (registro(this.cfg, this.pid) || {}).status === 'busy' && ocupado() && (inteira || comandos.abreTela(m.txt, this.cfg, this.cwd))) {
      const segue = () => (this.passo(), !!this.term && !this.fechada && this.fila.minhas.includes(m) && (ocupado() || (this.status === 'waiting' && !this.parouNoLimite())))
      m.segura = true
      while (segue()) await espera(500)
      while (this.aplicando) await this.aplicando
      if (!this.fila.minhas.includes(m)) return true
      if (!this.term || this.fechada) return false
      m.segura = false
      return this.entrega(m)
    }
    this.digita = true
    const cedo = 600 - (Date.now() - (this.achou || 0))
    if (cedo > 0) await espera(Math.min(cedo, 600))
    if (this.pedindo() && this.parouNoLimite()) {
      this.term.sendText('\x1b', false)
      await this.ate(() => !this.pedindo(), 3000)
    }
    if (this.telaAberta) await this.fechaTela()
    if (this.pedindo()) return false
    await this.ate(() => (this.passo(), !this.fila.minhas.some(x => x !== m && this.fila.noAr(x))), SEM_ECO_MS)
    if (!this.term || this.pedindo()) return false
    await this.limpaLinha()
    if (this.term && this.leitor.volta && this.leitor.volta.pid !== this.pid && !(await voltar.refaz(this))) return false
    if (!this.term || this.pedindo()) return false
    if (faz) return faz()
    if (!this.fila.minhas.includes(m) || m.cli) return true
    if (this.cortou && !comando(m.txt)) {
      this.cortou = false
      if (m.txt !== SEGUE) m.txt += CORTOU
    }
    const limpo = m.txt.replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '').trimEnd()
    this.ultimoTxt = limpo
    Object.assign(m, { t: Date.now(), indo: true, ocupado: this.status === 'busy' })
    this.guardaFila()
    if (!SEM_MENU.test(limpo)) repo.avisa(this), this.contaGemini()
    this.term.sendText(`\x1b[200~${limpo}${/\\$|(^|\s):\S+$/.test(limpo) ? ' ' : ''}\x1b[201~`, false)
    await espera(250 + Math.min(1500, limpo.length / 20))
    if (!this.term) return false
    if (this.pedindo()) {
      this.sobra = apaga([limpo])
      return false
    }
    this.term.sendText('\r', false)
    this.mandou = SEM_MENU.test(limpo) ? 0 : Date.now()
    this.ouve = limpo.startsWith('/') ? undefined : {}
    this.cego = undefined
    if (tamanho(limpo)) comandos.janela(this, m, tamanho(limpo))
    if (/^\/[^\s/]+(\s|$)/.test(limpo) && !SEM_MENU.test(limpo)) {
      const sabida = this.velha || comandos.soTerminal(limpo, this.cfg, this.cwd)
      if (sabida) m.calada = true, this.mandou = 0
      this.tela(m, limpo, sabida).catch(e => console.error('craude', e))
    }
    if (comando(limpo)) m.calada = m.calada || (m.ocupado && !comandos.meu(limpo, this.cfg, this.cwd))
    if (m.calada) this.sobra = apaga([limpo])
    m.olha = true
    return this.firma(m)
  }

  async firma(m) {
    const falta = () => this.fila.mudo(m) && !!this.term && !m.para
    const andou = () => [this.leitor.arq, path.join(this.cfg, 'sessions', this.pid + '.json')].some(a => { try { return fs.statSync(a).mtimeMs > m.t + 1000 } catch { return false } })
    m.cuida = m.cuida || Date.now()
    let acordou = 0
    for (let k = 0; ; k++) {
      const ms = PRAZO.olha[k] || PRAZO.olha.at(-1), fim = Date.now() + ms
      if (!falta() || (await this.ate(() => (this.passo(), !falta()), ms)) || !falta()) return true
      if (Date.now() - fim > PRAZO.outra) m.cuida = Date.now()
      if (this.fila.resumo) {
        m.cuida = Date.now()
        continue
      }
      if (andou()) acordou++
      if (k > 1 && acordou > 1 && (comando(m.txt) || shell(m.txt)) && (!m.ocupado || this.leitor.espera.anota)) break
      if (m.ocupado && k > 2 && !this.leitor.espera.anota && !['idle', 'shell'].includes(this.status)) {
        this.sobra = Math.max(this.sobra || 0, apaga([m.txt, m.txt]))
        return true
      }
      if (this.pedindo() || Date.now() - m.cuida > PRAZO.fim) break
      if (this.naFrente()) continue
      if (k > 2 && !m.deNovo && acordou && !comando(m.txt) && !shell(m.txt)) {
        m.deNovo = true
        this.sobra = Math.max(this.sobra || 0, apaga([m.txt, m.txt]))
        return this.entrega(m)
      }
      this.term.sendText('\r', false)
    }
    this.sobra = Math.max(this.sobra || 0, apaga([m.txt, m.txt]))
    this.leitor.recado = SUMIU
    this.mandou = 0
    return false
  }

  guardaTerminal(porque = TRABALHA) {
    if (!this.term) return
    this.mostrou = naVista(this.term, this.mostrou)
    this.deixa()
    naLista = this.term
    this.term.show(true)
    if (!this.calada) avisaSegue(porque)
  }

  deixa() {
    if (this.pid) soltas.add(this.pid)
    this.anota()
  }

  fecha() {
    this.fechada = true
    clearTimeout(this.relogio)
    clearTimeout(this.acordando)
    for (const o of this.olhos || []) if (o) o.para()
    abertas.delete(this)
    setTimeout(mudou)
    PEDE.pergunta.solta(this)
    repo.solta(this)
    if (this.arqPerg) for (const f of [this.arqPerg, this.arqPerg.replace(/\.json$/, '-segura')]) fs.rm(f, { force: true }, () => {})
    const pedidos = () => this.arqPerg && fs.rm(this.arqPerg.replace(/\.json$/, '-p.json'), { force: true }, () => {})
    if (!this.term) this.rasga(), pedidos()
    PEDE.plano.solta(this)
    for (const m of [...(this.voltas || []).splice(0).map(txt => ({ txt })), ...(this.pendentes ? [] : this.fila.minhas.filter(m => !m.t))]) this.volta(m)
    if (this.pendentes) return saindo.add(this), this.anota()
    const { status } = (this.term && registro(this.cfg, this.pid)) || {}
    if (status) this.status = ESTADOS.includes(status) ? status : 'busy'
    if (this.mandou || ['busy', 'shell', 'waiting'].includes(this.status)) this.guardaTerminal()
    else if (this.term && temHora(this)) this.guardaTerminal('tem algo marcado para depois')
    else if (this.term && !this.adotado && !naVista(this.term, this.mostrou)) termina(this.term, this.pid, this.casca), pedidos()
    else if (this.term) {
      this.deixa()
      const { term, pid, casca } = this
      if (!this.adotado && !this.calada) vscode.window.showInformationMessage('O Claude dessa conversa continua no terminal dela.', 'Encerrar').then(x => x && ![...abertas].some(c => c.term === term) && (termina(term, pid, casca), pedidos()))
    }
  }

  terminalFechou(pessoa) {
    this.soltaReserva()
    this.fechou = !pessoa ? '' : this.pid && this.status !== 'idle' ? 'meio' : 'fim'
    this.morre = pessoa && this.pid
    this.rasga()
    if (this.status === 'abrindo' && !this.pid && !pessoa) vscode.window.showErrorMessage(this.velha ? `CRAUDE: seu Claude Code (${this.v}) é antigo e não abriu aqui. Em um terminal, rode "claude update" e tente de novo.` : 'CRAUDE: o Claude fechou logo ao abrir. Rode "claude" em um terminal para ver o motivo.')
    this.term = this.pid = this.confirmando = undefined
    this.mandou = 0
    this.status = 'parada'
    this.gira()
  }
}

const TRABALHA = 'ainda está trabalhando'
const avisaSegue = porque => vscode.window.showInformationMessage(`Essa conversa ${porque}. Ela continua na lista até terminar.`)
function segue(cfg, sid) {
  const r = vivoDe(cfg, sid)
  return !r || ocioso(cfg, r) ? '' : (r.status || 'idle') === 'idle' ? 'tem algo marcado para depois' : TRABALHA
}
function fechaAba(sid, calada) {
  const c = [...abertas].find(c => c.sid === sid)
  if (c) return Object.assign(c, { calada, mostrou: false }), c.panel.dispose(), 'aba'
  const { aba } = porVer().find(p => p.x.sid === sid) || {}
  if (aba) lembradas = lembradas.filter(x => x.sid !== sid), vscode.window.tabGroups.close(aba)
  const f = filhos().find(f => f.sid === sid && vivo(f.pid))
  if (!f) return aba ? 'claude' : ''
  lembra({ ...f, xis: true, de: { ...f.de, mostrou: false } })
  olhaXis()
  return 'claude'
}

function abre(alvo) {
  const ja = [...abertas].find(c => c.sid === alvo.sid) || (vindo.has(alvo.sid) && { panel: vindo.get(alvo.sid) })
  if (ja) return ja.panel.reveal(ja.panel.viewColumn)
  const panel = vscode.window.createWebviewPanel('craude.conversa', 'Nova conversa', alvo.coluna || vscode.ViewColumn.Active, { enableScripts: true, enableFindWidget: true })
  const c = new Conversa(panel, alvo)
  c.desenha()
  if (alvo.nova) c.liga(['--session-id', alvo.sid])
  else if (alvo.de) c.liga(['--resume', alvo.de, '--fork-session', '--session-id', alvo.sid])
  else if (alvo.term) {
    c.adota(alvo.term, alvo.pid, daJanela(alvo.pid)).catch(e => vscode.window.showErrorMessage('CRAUDE: ' + e.message))
  } else acolheTodos().catch(e => console.error('craude', e))
  return c
}

let marcado
let soNossos
async function marcaTerminal() {
  const t = vscode.window.activeTerminal
  const so = naTela().length > 0 && naTela().every(deNos)
  if (so !== soNossos) vscode.commands.executeCommand('setContext', 'craude.soNossos', (soNossos = so))
  const nosso = !!t && [...abertas].some(c => c.term === t)
  const sim = nosso || (!!t && temClaude(await t.processId, contas()))
  if (sim !== marcado) vscode.commands.executeCommand('setContext', 'craude.terminalClaude', (marcado = sim))
}

let naLista
async function foiVer(t) {
  const antes = naLista
  naLista = t
  if (!t || !antes || antes === t) return
  if (!vscode.window.terminals.includes(antes)) return deNos(t) ? poeDela(antes) : undefined
  esperam.delete(t)
  const dela = () => [...abertas].find(c => c.term === t)
  const p = dela() ? 0 : await t.processId
  const c = dela(), f = !c && filhos().find(f => f.pid === p)
  if (c) c.mostrou = true, c.anota()
  else if (f) lembra({ ...f, de: { ...f.de, mostrou: true } })
}

let daPessoa = () => {}
const naTela = () => {
  const abas = vscode.window.tabGroups.all.flatMap(g => g.tabs).filter(t => vscode.TabInputTerminal && t.input instanceof vscode.TabInputTerminal).map(t => t.label)
  return vscode.window.terminals.filter(t => !(t.creationOptions || {}).hideFromUser && !abas.includes(t.name))
}
const deNos = t => /^Claude(:|$)/.test(t.name)
const nasceuAqui = t => /^Claude: /.test(t.name)
const usou = t => !!(t.state && t.state.isInteractedWith)
function poeDela(fechado) {
  const outro = naTela().find(t => !deNos(t))
  const fica = !!outro && !deNos(fechado) && usou(outro) && usou(fechado)
  const t = outro || daPessoa()
  if (t) t.show(!fica)
  if (!fica) vscode.commands.executeCommand('workbench.action.closePanel')
}

let ouvindo = 0
async function ouve() {
  const antes = ctx.workspaceState && ctx.workspaceState.get('perguntas')
  ouvindo++
  for (let n = 0; antes && antes.janela !== process.pid && orfaos.length && vivo(antes.janela) && n < SAI; n++) await espera(PRAZO.sai)
  ouvindo--
  const e = await PEDE.pergunta.escuta(antes && !vivo(antes.janela) ? antes : undefined)
  if (e && ctx.workspaceState && !(antes && antes.janela === process.pid)) ctx.workspaceState.update('perguntas', { ...e, janela: process.pid })
}

const contas = () => Object.keys(lerContas(opcao('configDirs') || []).mapa)
const trabalham = () => [
  ...contas().flatMap(cfg => vivosDe(cfg).map(pid => registro(cfg, pid))).filter(r => mesmo(r) && (/^sdk/.test(r.entrypoint || '') || (r.status && r.status !== 'idle'))),
  ...[...abertas].filter(c => c.mandou || c.pendentes || c.fila.minhas.length),
].map(x => x.cwd)

const ocupada = () => vindo.size > 0 || ouvindo > 0 || saindo.size > 0 || [...abertas].some(c => c.ocupada())
const junta = () => ({ orfaos, esperam: [...esperam], soltas: [...soltas], confiou: [...confiou], avisou, perguntas: PEDE.pergunta.junta(), conversas: [...abertas].map(c => c.junta()) })
function solta() {
  parou = true
  clearTimeout(recolhendo)
  for (const c of abertas) c.larga()
  abertas.clear()
  soltas.clear()
  esperam.clear()
  vindo.clear()
  orfaos = []
}

function ativa(context, achaConversa, medeConsumo, guardaLimites, avisaPainel, deixadas = [], herda, usadas, casca) {
  mudou = avisaPainel || mudou
  if (guardaLimites) limites = guardaLimites
  ctx = context
  parou = false
  CANCELA.ativa(pastaAjuste())
  emOutra = usadas || emOutra
  daPessoa = casca || daPessoa
  ativou = herda ? 0 : Date.now()
  lembradas = (ctx.workspaceState && ctx.workspaceState.get('abas')) || []
  naLista = vscode.window.activeTerminal
  acha = achaConversa
  consumo = medeConsumo
  const guarda = d => context.subscriptions.push(d)
  const delas = emOutra()
  orfaos = [...new Map((herda ? herda.orfaos : [...deixadas.filter(f => !delas.has(f.pid)), ...filhos()]).map(f => [f.pid, { ...f }])).values()]
  guarda({ dispose: solta })
  const aviso = setTimeout(avisaFila, VOLTA_MS)
  guarda({ dispose: () => clearTimeout(aviso) })
  if (orfaos.length || comXis().length) recolhendo = setTimeout(recolhe, VOLTA_MS)
  const vigia = setInterval(() => vscode.window.state.focused && marcaTerminal(), 2000)
  guarda({ dispose: () => clearInterval(vigia) })
  guarda(vscode.window.onDidChangeActiveTerminal(t => (foiVer(t), marcaTerminal())))
  const chegou = t => acolhe(t).catch(e => console.error('craude', e))
  guarda(vscode.window.onDidOpenTerminal(chegou))
  if (!herda) vscode.window.terminals.forEach(chegou)
  guarda(vscode.window.onDidCloseTerminal(t => Promise.resolve(t.processId).then(p => soltas.delete(p))))
  guarda(vscode.window.onDidCloseTerminal(t => [...abertas].filter(c => c.term === t).forEach(c => c.terminalFechou((t.exitStatus || {}).reason === 3  ))))
  guarda(vscode.window.registerWebviewPanelSerializer('craude.conversa', {
    async deserializeWebviewPanel(panel, s) {
      if (!s || !s.sid || vindo.has(s.sid)) return panel.dispose()
      vindo.set(s.sid, panel)
      const fechou = panel.onDidDispose(() => vindo.delete(s.sid))
      for (let n = 0; n < SAI && vindo.has(s.sid) && presa(s.sid); n++) await espera(PRAZO.sai)
      fechou.dispose()
      if (!vindo.delete(s.sid)) return
      const ja = [...abertas].find(c => c.sid === s.sid)
      if (ja) {
        const txt = [s.rascunho, ...(s.anexos || []).map(a => a.arq)].filter(Boolean).join('\n')
        if (txt) ja.volta({ txt })
        ja.panel.reveal(ja.panel.viewColumn)
        return panel.dispose()
      }
      const paga = limites.vazia && !fs.existsSync(arquivo(s.cfg, s.cwd || '', s.sid) || '') && !presa(s.sid) && !acha(s.sid) && limites.vazia(s.cfg)
      const c = new Conversa(panel, paga ? { ...s, cfg: paga } : s)
      c.vez = acolheTodos().then(() => {
        if (esperam.size) semAba()
        if (c.status === 'parada' && !c.term) c.fechou = 'saiu'
      }).catch(e => console.error('craude', e))
    },
  }))
  guarda(vscode.window.tabGroups.onDidChangeTabs(e => e.closed.some(daAba) && ((fechouAba = true), semAba())))
  if (!herda) {
    const paradas = setTimeout(() => {
      if (abertas.size || vindo.size || !vscode.window.tabGroups.all.some(g => g.activeTab && daAba(g.activeTab))) return
      vscode.window.showWarningMessage('As extensões reiniciaram e as conversas abertas congelaram.', 'Recarregar a janela').then(x => x && vscode.commands.executeCommand('workbench.action.reloadWindow'))
    }, PARADAS_MS)
    return guarda({ dispose: () => clearTimeout(paradas) })
  }
  for (const [t, f] of herda.esperam || []) esperam.set(t, f)
  avisou = herda.avisou
  PEDE.pergunta.herda(herda.perguntas)
  for (const p of herda.confiou) confiou.add(p)
  for (const p of herda.soltas) soltas.add(p)
  for (const c of herda.conversas) new Conversa(c.panel, c.dados, c)
  if (comXis().length) olhaXis()
}

function minhas() {
  const daqui = [...abertas].map(c => ({ sid: c.sid, cfg: c.cfg, cwd: c.cwd, nome: c.leitor.titulo || (c.leitor.itens.find(i => i.k === 'voce') || {}).txt || '', sinal: c.sinal || undefined, acao: c.acaoAgora || undefined, titulo: liso(c.panel.title) }))
  const conversas = [...daqui, ...porVer().map(p => p.x)]
  guardaAbas(conversas)
  return { conversas, filhos: filhos().map(f => f.pid), voltam: filhos(), abas: [...abertas].map(c => c.pid || c.casca).concat([...soltas], [...ficam()]).filter(Boolean) }
}
const ficam = () => new Set(orfaos.filter(f => f.fica).map(f => f.pid))

const vendo = sid => vscode.window.state.focused && [...abertas].some(c => c.sid === sid && c.panel.visible)

function novidade(sid, estado) {
  const c = [...abertas].find(x => x.sid === sid)
  if (!c || !c.pronto) return undefined
  const b = c.barrado()
  if (b) return { tipo: 'limite', txt: b.sozinho ? 'Continua sozinho quando ele voltar.' : 'Abra para ver o que dá para fazer.' }
  if (estado === 'espera') {
    const p = c.pede() || {}
    return { txt: p.txt || (p.tipo === 'permissao' ? 'Pede para fazer: ' + p.nome : '') }
  }
  const u = c.ultima()
  if (!u || !['fala', 'erro'].includes(u.k)) return u === undefined ? undefined : null
  if (u.k === 'fala') return { tipo: pergunta(u.txt) ? 'pergunta' : 'pronta', txt: u.txt }
  return { tipo: 'erro', txt: '' }
}

async function daqui(pid) {
  if (pai(pid) === process.pid) return { vendo: false }
  const t = await terminalDe(pid)
  const c = [...abertas].find(c => c.term === t)
  return t && { vendo: vscode.window.state.focused && (c ? c.naFrente() : vscode.window.activeTerminal === t) }
}

function religa(cfg) {
  const l = [...abertas].filter(c => c.cfg === cfg && c.term && !c.adotado && !c.temConversa())
  const escrita = l.some(c => c.pendentes || c.fila.minhas.length)
  for (const c of l) (c.status = 'parada'), c.term.dispose()
  return escrita
}

function vaiEmbora() {
  for (const { cfg, pid } of [...[...abertas].filter(c => c.term && !c.adotado), ...orfaos]) {
    const r = pid && registro(cfg, pid)
    if (r && ocioso(cfg, r)) encerra(r)
  }
}

const naFrente = () => (([...abertas].find(c => c.panel.active) || [...abertas].find(c => c.panel.visible) || {}).sid)

const pastas = () => ({ imagens: IMAGENS, perguntas: pastaAjuste() })

const acorda = () => abertas.forEach(c => c.acorda())
const contaAjudas = () => abertas.forEach(c => c.pid && c.contaGemini())

module.exports = { PRAZO, acorda, avisaSegue, contaAjudas, comoAbrir, ativa, abre, cli, daqui, entra, fechaAba, ficam, junta, ocupada, olhaClaude, religa, terminalDe, vaiEmbora, minhas, naFrente, novidade, pastas, porVer, segue, vendo }
