const vscode = require('vscode')
const cp = require('child_process')
const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')
const chat = require('./chat')
const contexto = require('./contexto')
const assina = require('./assina')
const { BASE, dentro, json, limpa, login, pastas: pastasDeConta } = require('./contas')
const gosto = require('./gosto')
const { Avisos, enderecoDaJanela, frase, sistema } = require('./aviso')
const { pastaLeitura } = require('./limite')
const { Medidor } = require('./medidor')
const memoria = require('./memoria')
const { arquivo, pastaDaFala, registro, vivo } = require('./leitor')
const { limpa: limpaDisco } = require('./limpeza')
const { padrao } = require('./modelos')
const varias = require('./varias')
const pastas = require('./pastas')
const acesso = require('./acesso')
const quem = require('./quem')
const abas = require('./abas')
const antigravity = require('./antigravity')
const ajudas = require('./ajudas')
const codex = require('./codex')
const outraConta = require('./outras')
const deepseek = require('./deepseek')
const saldo = require('./saldo')
const conectores = require('./conectores')
const cancela = require('./cancela')
const { Titulos } = require('./titulos')
const { PASSA, acha, esqueceVelhas, menusNovos, quieta, saiu, troca } = require('./troca')
const edicao = require('./edicao')
const instalado = edicao.instalado()

const PERIODO_MS = 4000
const VELHO_S = 12

let view, solto, relogio, estado, medidor
const noTopo = () => ((((((janela.context || {}).extension || {}).packageJSON || {}).contributes || {}).menus || {})['view/title'] || []).some(m => m.command === 'craude.soltar')
const tela = () => solto || view
let subiuEm = 0
let janela
let fios = []
const largou = () => janela && janela.app !== module.exports

const opcao = n => vscode.workspace.getConfiguration('craude').get(n)
const dir = () => limpa(opcao('dataDir') || path.join(os.homedir(), '.cache', 'craude'))
const minha = () => path.join(dir(), 'janelas', process.pid + '.json')

function conta() {
  const amb = vscode.workspace.getConfiguration('claudeCode')
  const cfg = vscode.workspace.isTrusted === false ? (amb.inspect('environmentVariables') || {}).globalValue : amb.get('environmentVariables')
  const pin = Array.isArray(cfg) && cfg.find(e => e && e.name === 'CLAUDE_CONFIG_DIR' && e.value)
  return limpa((pin && pin.value) || process.env.CLAUDE_CONFIG_DIR || BASE)
}

let editada
function pasta() {
  const w = vscode.workspace.workspaceFolders || []
  return ((w.length > 1 && w.find(f => f.uri.fsPath === editada)) || w[0] || { uri: { fsPath: os.homedir() } }).uri.fsPath
}
function olhaPasta(ed) {
  const f = ed && ed.document && vscode.workspace.getWorkspaceFolder(ed.document.uri)
  if (f) editada = f.uri.fsPath
}

function pastaDaConversa(sid, dela) {
  const eu = conta()
  const mapa = (estado && estado.mapa) || {}
  return (sid && [eu, ...Object.keys(mapa).sort((a, b) => (mapa[b] === mapa[eu]) - (mapa[a] === mapa[eu]))].sort((a, b) => (mapa[b] === dela) - (mapa[a] === dela)).find(c => arquivo(c, pasta(), sid))) || eu
}

const lido = () => (estado && !estado.erro && estado.contas ? estado : { contas: {}, mapa: {} })
const daVez = () => (conta() === BASE ? varias.daVez(lido()) : undefined)
function contaNova() {
  const minha = lido().mapa[conta()]
  return daVez() || varias.nova(lido(), minha, Date.now() / 1000) || { id: minha }
}
function pastaNova(id = contaNova().id) {
  return (id && id !== lido().mapa[conta()] && varias.pastaDe(lido().mapa, id)) || conta()
}

function lugar(sid, dela, cwd, cfg = sid ? pastaDaConversa(sid, dela) : pastaNova(dela)) {
  const arq = sid && !cwd && arquivo(cfg, pasta(), sid)
  return { cfg, cwd: cwd || (arq && pastaDaFala(arq)) || (sid ? (conversas().find(x => x.sid === sid) || {}).cwd || pasta() : pastas.proxima()), coluna: coluna() }
}
function coluna() {
  const { all, activeTabGroup } = vscode.window.tabGroups
  if (!solto || !activeTabGroup || activeTabGroup.viewColumn !== solto.viewColumn) return undefined
  const l = all.filter(g => g.viewColumn !== solto.viewColumn)
  return (l.find(g => g.tabs.some(t => /craude\.conversa/.test((t.input || {}).viewType || ''))) || l[0] || {}).viewColumn
}
const abrir = (sid, dela, cwd, cfg) => largou() ? janela.app.abrir(sid, dela, cwd, cfg) : (fechei.delete(sid), chat.abre({ ...lugar(sid, dela, cwd, cfg), sid: sid || crypto.randomUUID(), nova: !sid }))

async function escolhe(cwd) {
  atualiza()
  const l = varias.livres(lido(), lido().mapa[conta()])
  const deles = Object.keys(outraConta.OUTRAS).filter(id => !(id === 'codex' ? semCodex() : semGoogle()) && outraConta.pronta(id, dir()))
  if (l.length + deles.length < 2 && !(l[0] || {}).chave) return abrir(undefined, undefined, cwd)
  const outra = cwd ? pastas.deFora(cwd) && pastas.nome(cwd) : (pastas.outra() || {}).nome
  const { id } = varias.daVez(lido()) || varias.primeira(l, Date.now() / 1000) || {}
  const q = await vscode.window.showQuickPick(l.map(c => ({ label: c.nome, description: [c.limite && `${Math.round(c.limite.pct)}% usado`, c.chave && (c.saldo && c.saldo.diz ? `${c.saldo.diz} de saldo` : 'pago por uso'), c.id === id && 'use primeiro'].filter(Boolean).join(', '), conta: c.id })).concat(deles.map(x => ({ label: outraConta.OUTRAS[x].linha, description: `${Math.round(outraConta.OUTRAS[x].le.olha(dir()).pct)}% usado, abre na tela dele`, outra: x }))), { placeHolder: `Nova conversa${outra ? ` na pasta ${outra}` : ''} em qual conta?` })
  if (q) q.outra ? conversaDe(q.outra, cwd) : abrir(undefined, q.conta, cwd)
}
const conversaDe = (id, cwd) => outraConta.conversa(id, vscode, { dir: dir(), cwd: cwd || pastas.proxima(), coluna: coluna() })

const fechei = new Map()
const ouvi = new Map()
const OUVEM_MS = 10000
function fecha(sid, dela) {
  if (largou()) return janela.app.fecha(sid, dela)
  const porque = chat.segue(pastaDaConversa(sid, dela), sid)
  if (chat.fechaAba(sid) !== 'aba' && porque) chat.avisaSegue(porque)
  fechei.set(sid, { t: Date.now(), fica: !!porque })
  ja()
}
const pedidos = () => [...fechei].filter(([, x]) => Date.now() - x.t < OUVEM_MS).map(([sid, x]) => [sid, x.t])
function atende(notas) {
  for (const [sid, t] of notas.filter(j => j.janela !== process.pid).flatMap(j => j.fecha || [])) {
    if (Date.now() - t > OUVEM_MS || t <= (ouvi.get(sid) || 0)) continue
    ouvi.set(sid, t)
    chat.fechaAba(sid, true)
  }
}
function ouveX() {
  const d = path.dirname(minha())
  atende(fs.readdirSync(d).filter(x => x.endsWith('.json')).map(n => ({ ...json(path.join(d, n)), janela: parseInt(n, 10) })))
}
function tiraFechadas(notas) {
  const comAba = new Set(notas.flatMap(j => (j.conversas || []).map(t => t.sid)))
  const fica = a => {
    const x = a.tipo === 'conversa' && fechei.get(a.sid)
    if (!x) return true
    const segue = x.fica || a.roda || a.espera
    if (Date.now() - x.t < OUVEM_MS || !(segue || comAba.has(a.sid))) return segue
    return fechei.delete(a.sid)
  }
  for (const c of Object.values(estado.contas)) c.agentes = c.agentes.filter(fica)
}

function conversas() {
  const e = estado && !estado.erro ? estado : { contas: {}, recentes: {} }
  return [...Object.values(e.contas).flatMap(c => c.agentes), ...Object.values(e.recentes).flat()]
}

async function irPara(sid, dela, cwd, cfg) {
  if (largou()) return janela.app.irPara(sid, dela, cwd, cfg)
  const { aba } = chat.porVer().find(p => p.x.sid === sid) || {}
  if (aba && (await naFrente(t => t === aba))) return
  const { oficial } = conversas().find(x => x.sid === sid && x.oficial) || {}
  if (oficial && oficial.janela === process.pid && (await frente(oficial.titulo))) return
  if (oficial && !oficial.achou) return vscode.window.showInformationMessage(`Essa conversa está aberta em outra janela do ${edicao.editor(vscode)}.`)
  const c = conversas().find(x => x.sid === sid && x.pid)
  const daqui = c && (!estado.mapa || estado.mapa[cfg || pastaDaConversa(sid, dela)] === estado.mapa[conta()])
  if (daqui && !vscode.casa && c.entry === 'claude-vscode') return vscode.commands.executeCommand('claude-vscode.editor.open', sid)
  const t = c && (await chat.terminalDe(c.pid))
  if (largou()) return janela.app.irPara(sid, dela, cwd, cfg)
  if (t) return chat.abre({ ...lugar(sid, dela, cwd, cfg), sid, term: t, pid: c.pid })
  return abrir(sid, dela, cwd, cfg)
}

function mede() {
  const fora = opcao('externalCollector')
  if (!Array.isArray(fora) || !fora.length) {
    if (!medidor || medidor.dir !== dir()) medidor = new Medidor(dir(), () => [conta(), ...(opcao('configDirs') || [])], () => opcao('readLimits') !== false)
    return medidor.assume()
  }
  if (Date.now() - subiuEm < 15000) return
  subiuEm = Date.now()
  const p = cp.spawn(fora[0], fora.slice(1).map(a => a.replace(/^~(?=\/)/, os.homedir())), { detached: true, stdio: 'ignore' })
  p.on('error', err => tela() && tela().webview.postMessage({ erro: String(err.message) }))
  p.unref()
}

function soAbertas() {
  if (!estado || !estado.contas) return
  const filhos = new Set()
  const vistas = new Set()
  const notas = []
  const d = path.dirname(minha())
  for (const n of fs.readdirSync(d).filter(x => x.endsWith('.json'))) {
    const j = json(path.join(d, n)) || {}
    const aberta = vivo(parseInt(n, 10))
    if (!aberta && !(j.filhos || []).some(vivo)) {
      fs.rmSync(path.join(d, n), { force: true })
      continue
    }
    for (const p of j.filhos || []) filhos.add(p)
    if (!aberta) continue
    notas.push({ ...j, janela: parseInt(n, 10) })
    for (const p of j.abas || []) vistas.add(p)
  }
  for (const c of Object.values(estado.contas)) c.agentes = c.agentes.filter(a => a.tipo !== 'conversa' || a.roda || a.espera || !filhos.has(a.pid) || vistas.has(a.pid))
  abas.junta(estado, notas.flatMap(j => [j, { conversas: abas.oficiais(estado, j, j.janela) }]))
  tiraFechadas(notas)
  atende(notas)
}

function aoVivo() {
  if (!estado || !estado.contas) return
  const pastas = Object.keys(estado.mapa || {})
  const ficam = chat.ficam()
  for (const [id, c] of Object.entries(estado.contas))
    for (const a of c.agentes) {
      if (a.tipo !== 'conversa' || !a.pid) continue
      const r = pastas.filter(p => estado.mapa[p] === id).map(p => registro(p, a.pid)).find(x => x && x.sessionId === a.sid)
      if (r && r.cwd) a.cwd = r.cwd
      if (r && r.status) Object.assign(a, { roda: r.status === 'busy' ||(ficam.has(a.pid) && r.status !== 'waiting'), espera: r.status === 'waiting' })
    }
}

const GRUPO = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth']
async function frente(titulo) {
  return naFrente(t => t.label === titulo && t.input && /claudeVSCodePanel/.test(t.input.viewType || ''))
}
async function naFrente(quer) {
  for (const g of vscode.window.tabGroups.all) {
    const n = g.tabs.findIndex(quer)
    if (n < 0 || !GRUPO[g.viewColumn - 1]) continue
    await vscode.commands.executeCommand(`workbench.action.focus${GRUPO[g.viewColumn - 1]}EditorGroup`)
    await vscode.commands.executeCommand('workbench.action.openEditorAtIndex', n)
    return true
  }
  return false
}
let nomeador
const titulos = () => (nomeador && path.dirname(nomeador.arq) === dir() ? nomeador : (nomeador = new Titulos(path.join(dir(), 'titulos.json'))))
const gb = mb => (mb / 1024).toFixed(1).replace('.', ',') + ' GB'
const SEMPRE = 'Devolver sempre que faltar', AGORA = 'Só agora'
async function devolve() {
  let pediu
  const rendeu = await memoria.passo(dir(), opcao('freeMemory'), async (guardado, livre) => {
    const x = await vscode.window.showInformationMessage(`O Windows está com só ${gb(livre)} de memória livre, e o WSL guarda ${gb(guardado)} de arquivos que já leu. Devolver ao Windows? Nada é fechado.`, SEMPRE, AGORA, 'Nunca')
    pediu = x === SEMPRE || x === AGORA
    return { [SEMPRE]: 'always', [AGORA]: 'once', Nunca: 'never' }[x]
  })
  if (pediu) vscode.window.showInformationMessage(rendeu > 100 ? `Pronto: ${gb(rendeu)} voltaram para o Windows.` : 'O Windows quase não ganhou memória com isso: o que a ocupa agora são os programas abertos.')
}

async function batiza() {
  if (opcao('liveTitles') === false) return
  atualiza()
  const l = []
  const vez = varias.daVez(lido())
  const paga = vez && varias.pastaDe(estado.mapa, vez.id)
  for (const [id, c] of Object.entries((estado && estado.contas) || {})) {
    if (!paga && (!varias.pode(c) || c.soma === false)) continue
    for (const a of c.agentes) {
      if (a.tipo !== 'conversa' || !a.pid || !a.roda || !(await chat.daqui(a.pid))) continue
      const cfg = pastaDaConversa(a.sid, id)
      const arq = arquivo(cfg, pasta(), a.sid)
      const onde = (arq && pastaDaFala(arq)) || ''
      if (!guardada(onde)) l.push({ sid: a.sid, nome: a.nome, cfg: (paga || cfg) === BASE ? '' : paga || cfg, arq })
    }
  }
  if (await titulos().passo(l, Date.now() / 1000, chat.comoAbrir, opcao('environment'))) ja()
}

const rotulos = () => vscode.window.tabGroups.all.flatMap(g => g.tabs).filter(t => t.input && /claudeVSCodePanel/.test(t.input.viewType || '')).map(t => t.label)
const anota = () => abas.anota(minha(), { cfg: conta(), ...(vscode.casa ? { casa: 'app', cwd: vscode.casa.nota, pasta: pastas.proxima() } : { cwd: pasta(), pasta: (pastas.outra() || {}).cwd }), ...chat.minhas(), titulos: rotulos(), fecha: pedidos() })

const comoCortar = a => ({ fora: opcao('externalStop'), principal: a.pid || (conversas().find(c => c.sid === a.sid && c.tipo === 'conversa' && c.pid) || {}).pid })
function corta(id) {
  const a = conversas().find(c => c.id === id && c.tipo !== 'conversa')
  if (!a) return
  const feito = () => !largou() && (ja(), chat.acorda())
  cancela.corta(a, { ...comoCortar(a), cfgs: Object.keys((estado && estado.mapa) || {}), feito })
  feito()
}

let lidoEm = 0
function atualiza() {
  if (largou()) return
  if (estado && Date.now() - lidoEm < PERIODO_MS - 300) return
  lidoEm = Date.now()
  anota()
  try {
    estado = JSON.parse(fs.readFileSync(path.join(dir(), 'estado.json'), 'utf8'))
  } catch {
    estado = undefined
  }
  if (estado && estado.contas && estado.mapa) varias.completa(estado, pastasDeConta(dasContas())), saldo.veste(dir(), estado, Date.now() / 1000)
  for (const c of Object.values((estado && estado.contas) || {}))
    for (const a of c.agentes) {
      const n = a.tipo === 'conversa' && a.teto && contexto.le(dir(), a.sid)
      if (n) Object.assign(a, { tetoConta: a.teto, teto: n })
    }
  aoVivo()
  soAbertas()
  if (estado && estado.contas && opcao('liveTitles') !== false) for (const c of Object.values(estado.contas)) titulos().veste(c.agentes)
  if (estado && estado.contas) varias.tira(estado, gosto.le(dir()).fora), varias.cores(dir(), estado, opcao('accountColors') || {})
  if (!estado || Date.now() / 1000 - estado.t > VELHO_S) Promise.resolve(mede()).catch(falha)
}

function tetoNovo(cfg, id, c) {
  const modelo = padrao(cfg).modelo
  if (modelo) return contexto.nosso(cfg, modelo) || Medidor.prototype.teto(cfg, { modelo, ctx: 0, maior: 0 })
  return Math.max(0, ...((c && c.agentes) || []).filter(x => x.tipo === 'conversa').map(x => x.tetoConta || x.teto || 0)) || null
}

function contaDoAjudante(marca, parte, frase) {
  try {
    fs.writeFileSync(path.join(dir(), marca + '.dito'), '', { flag: 'wx' })
  } catch {
    return
  }
  vscode.window.showInformationMessage(frase, 'Entendi', 'Tirar').then(x => x === 'Tirar' && (gosto.cala(dir(), parte), muda()), falha)
}
const contaDoGoogle = () => contaDoAjudante('antigravity', 'gemini', 'O Gemini, do Antigravity, agora ajuda o Claude com áudio, vídeo e imagem. O que você mandar para isso vai para o Google, que pode usar para melhorar os produtos dele.')
const contaDaOpenai = () => contaDoAjudante('codex-busca', 'codex', 'O Codex, da OpenAI, agora ajuda o Claude com imagens, com buscas no código do projeto e conferindo código de login, pagamento e dados. O que ele recebe ou lê para isso vai para a OpenAI, pela sua conta do ChatGPT, e ela pode usar para melhorar os modelos dela, conforme a sua conta.')
const semGoogle = () => (gosto.le(dir()).some || []).includes('gemini')
const semCodex = () => (gosto.le(dir()).some || []).includes('codex')
const real = p => { try { return fs.realpathSync(p) } catch { return p } }
const guardada = cwd => (opcao('liveTitlesExclude') || []).map(limpa).some(f => !cwd || dentro(limpa(cwd), f) || dentro(limpa(cwd), real(f)))
const avisou = f => fs.existsSync(path.join(dir(), f + '.dito'))
const avisoDoCodex = () => (avisou('codex-busca') ? 2 : avisou('codex') ? 1 : 0)
const parou = (id, d) => ajudas.parou(gosto.le(dir()), id, d)
const doGoogle = () => { const d = !semGoogle() && antigravity.olha(dir()); return !parou('gemini', d) && d }
const doCodex = () => { const d = !semCodex() && codex.olha(dir()); return !parou('codex', d) && d }
const ajudaFora = cwd => (guardada(cwd) ? '' : ajudas.texto(doGoogle(), doCodex(), avisoDoCodex()))
const ajudaNao = cwd => (guardada(cwd) || semGoogle() || parou('gemini', antigravity.olha(dir())) ? 'G' : '') + (guardada(cwd) || semCodex() || parou('codex', codex.olha(dir())) ? 'ORB' : '')

const contas1 = new Map()
function consumo(sid, cfg) {
  atualiza()
  const q = sid + '|' + cfg
  if ((contas1.get(q) || {}).em !== lidoEm) contas1.set(q, { em: lidoEm, v: consome(sid, cfg) })
  return contas1.get(q).v
}
function consome(sid, cfg) {
  const e = estado && !estado.erro ? estado : { contas: {}, mapa: {} }
  const a = conversas().find(c => c.sid === sid && c.tipo !== 'ajudante') || {}
  const c = e.contas[e.mapa[cfg]]
  const gasta = q => q.vivo ?? q.min ?? 0
  const filhos = conversas().filter(f => f.sid === sid && f.tipo === 'ajudante' && f.roda)
  const equipe = estado && !estado.erro && conversas().filter(f => f.roda && (f.tipo === 'robo' ? f.dono === sid : f.tipo === 'ajudante' && f.sid === sid))
    .map(f => ({ id: f.id, sid: f.sid, nome: f.nome, tipo: f.tipo, onde: f.onde, uso: f.uso, desde: f.desde, faz: f.faz, vivo: gasta(f), x: cancela.marca(f, comoCortar(f)) }))
  return {
    equipe: equipe || undefined, teto: a.teto || tetoNovo(cfg, e.mapa[cfg], c), min: gasta(a) + filhos.reduce((t, f) => t + gasta(f), 0), ajudantes: filhos.length,
    daltonico: gosto.le(dir()).daltonico, voz: gosto.le(dir()).voz, calado: (gosto.le(dir()).some || []).includes('aviso'), padrao: tetoNovo(cfg, e.mapa[cfg], c), conta: c && { nome: c.nome, cor: c.cor, tom: c.tom, letra: c.letra, limite: c.limite, cinco: c.cinco, acaba: ((c.previsao || {}).agora || {}).acaba, semLimite: c.semLimite, saldo: c.saldo },
  }
}

let olhei = 0
let maisNova
let trocando = false
function versaoNova() {
  if (Date.now() - olhei > 60000 && janela) {
    olhei = Date.now()
    maisNova = acha(janela.pasta)
  }
  return maisNova ? maisNova.v : ''
}
const RECARREGA = 'Recarregar a janela'
async function atualizaVersao() {
  const nova = maisNova
  if (!nova || trocando) return
  trocando = true
  passo()
  try {
    if (vscode.casa) return await quieta(module.exports), vscode.casa.reinicia()
    await troca(janela, nova)
    vscode.window.showInformationMessage(`Pronto, CRAUDE ${nova.v} em uso. Nenhuma conversa parou.${menusNovos(janela.inicial, nova.pasta) ? ` Os menus e ajustes novos aparecem quando o ${edicao.editor(vscode)} abrir de novo.` : ''}`)
  } catch (e) {
    console.error('craude', e)
    const txt = e.ocupada ? 'Uma conversa está abrindo ou mudando de ajuste. Tente atualizar de novo em um minuto.'
      : e.recarrega ? 'Esta versão nova só entra recarregando a janela.' : 'Não deu para atualizar agora. A versão de antes continua e nenhuma conversa parou.'
    vscode.window.showWarningMessage(txt, ...(e.ocupada ? [] : [RECARREGA])).then(x => x && vscode.commands.executeCommand('workbench.action.reloadWindow'))
  } finally {
    trocando = false
    passo()
  }
}

let podeFora = false
function abreFora() {
  if (!podeFora) return
  return vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'Abrindo o CRAUDE fora do VS Code…' }, () => instalado.abreFora(meu.extensionPath))
    .then(x => x && vscode.window.showWarningMessage(x), e => vscode.window.showErrorMessage('CRAUDE: ' + e.message))
}

const avisos = new Avisos()
const falando = new Set()
let barra
let proxima
async function longe(titulo, txt, tag, som) {
  if (vscode.window.state.focused) return false
  const app = vscode.env.uriScheme
  const w = vscode.workspace.workspaceFile || (vscode.workspace.workspaceFolders || [{}])[0].uri
  const abre = enderecoDaJanela(app, w && w.scheme !== 'untitled' && w.fsPath, vscode.env.remoteName, process.env.WSL_DISTRO_NAME)
  return sistema(titulo, txt, { app, remoto: vscode.env.remoteName, abre, tag, som })
}
async function avisa(c) {
  const aqui = await chat.daqui(c.pid)
  const que = chat.novidade(c.sid, c.estado)
  const so = opcao('notices') === 'questions'
  if (!aqui || aqui.vendo || que === null || (so && c.estado !== 'espera' && (que || {}).tipo !== 'pergunta')) return avisos.esquece(c.sid)
  const [titulo, txt] = frase(c.nome || 'Uma conversa', c.estado, que)
  if ((await longe(titulo, txt, c.sid, c.estado === 'espera')) || falando.has(c.sid)) return
  falando.add(c.sid)
  const x = await vscode.window.showInformationMessage(txt ? `${titulo}. ${txt}` : titulo, 'Abrir')
  falando.delete(c.sid)
  if (x) irPara(c.sid, c.conta)
}

const logins = new Map()
const LOGIN_MS = 6 * 3600e3
let loginEm = 0
let perguntando = 0
const nossas = () => varias.lista(estado, estado.mapa[conta()])
const pastasNossas = () => { const ids = new Set([...nossas(), ...Object.values(estado.contas).filter(c => c.saiu)].map(c => c.id)); return Object.keys(estado.mapa).filter(p => ids.has(estado.mapa[p])) }
const deQuem = new Map()
async function olhaLogins() {
  loginEm = Date.now()
  perguntando++
  try {
    for (const p of pastasNossas()) {
      deQuem.set(p, login(p).id)
      logins.set(p, acesso.le(await chat.cli(p, ['auth', 'status'])))
    }
  } finally {
    perguntando--
  }
  passo()
}
const semLogin = id => Object.keys(estado.mapa).find(p => estado.mapa[p] === id && acesso.falta(logins.get(p), Date.now() / 1000))

const entrando = new Map()
async function entrar(qual) {
  if (!estado || !estado.contas) return void vscode.window.showInformationMessage('O CRAUDE ainda está abrindo. Tente de novo em alguns segundos.')
  const l = nossas(), agora = Date.now() / 1000
  let c = estado.contas[estado.mapa[qual] || qual]
  const nova = !c && !l.length && conta()
  if (!c && !nova) {
    const ate = x => (logins.get(varias.pastaDe(estado.mapa, x.id)) || {}).fim
    const x = await vscode.window.showQuickPick(l.map(x => ({ label: x.nome, description: x.email || '', detail: semLogin(x.id) ? 'Precisa entrar de novo' : ate(x) ? `Login vale até ${acesso.dia(ate(x))}` : '', c: x })), { placeHolder: 'Entrar de novo em qual conta?' })
    if (!x) return
    c = x.c
  }
  if (nova && (await chat.olhaClaude()).falta) return
  if (largou()) return janela.app.entrar(c && c.id)
  const cfg = nova || (estado.mapa[qual] ? qual : semLogin(c.id) || varias.pastaDe(estado.mapa, c.id))
  if (login(cfg).chave) return deepseek.poe(vscode, { cfg, mostra: chegou, abre: nele })
  if (entrando.has(cfg)) return entrando.get(cfg).t.show()
  const antes = login(cfg), quer = antes.email || quem.sabe(dir(), cfg)
  return acompanha({ cfg, c: c || { nome: 'Claude' }, agora, antes, quer, onde: quem.fala(estado, cfg), tem: tem(cfg), t: chat.entra(cfg, c ? c.nome : 'Claude', quer) })
}

async function trocar(qual, quer) {
  if (!estado || !estado.contas) return
  const cfg = estado.mapa[qual] ? qual : varias.pastaDe(estado.mapa, qual)
  if (!cfg) return
  if (login(cfg).chave) return deepseek.poe(vscode, { cfg, mostra: chegou, abre: nele })
  const onde = quem.fala(estado, cfg), antes = login(cfg), delas = tem(cfg)
  if (!quer && !entrando.has(cfg)) {
    const junto = cfg === BASE ? '' : oficialSegue(antes)
    const sao = quem.conhecidos(dir(), Object.keys(estado.mapa)).filter(l => !quem.igual(l.email, antes.email)).map(l => [l.email, delas[l.id] && `já está n${delas[l.id]}, dividem um limite só`])
    quer = await quem.pergunta(vscode.window, { title: `Qual e-mail entra n${onde}?${junto && ` ${junto}`}`, nota: 'As conversas abertas nela não param. Se o celular estiver ligado nelas, ele desconecta.', sao })
    if (!quer) return
    if (largou()) return janela.app.trocar(cfg, quer)
  }
  if (entrando.has(cfg)) return entrando.get(cfg).t.show()
  return acompanha({ cfg, c: { nome: onde.slice(2) }, agora: Date.now() / 1000, antes, quer, onde, tem: delas, troca: true, t: chat.entra(cfg, onde.slice(2), quer) })
}
const tem = cfg => (cfg === BASE ? {} : Object.fromEntries(Object.keys(estado.contas).filter(id => id !== estado.mapa[cfg]).map(id => varias.pastaDe(estado.mapa, id)).filter(Boolean).map(p => [login(p).id, quem.fala(estado, p)])))
const oficialSegue = antes => (antes.email && estado.mapa[BASE] && login(BASE).id === antes.id ? `A extensão oficial continua com ${antes.email}.` : '')

const mudaram = () => (estado && estado.contas && !largou() ? quem.olha(dir(), Object.keys(estado.mapa)) : [])
const certo = k => mudaram().filter(m => m.k === k).forEach(m => quem.lembra(dir(), m.cfg)) || ja()
const desfaz = async k => { const m = mudaram().find(x => x.k === k); return m && trocar(m.cfg, m.de) }
async function avisaTroca(m) {
  const onde = quem.fala(estado, m.cfg)
  if (await longe(`${onde[0].toUpperCase()}${onde.slice(1)} mudou de conta`, `Era ${m.de}, agora é ${m.para}`, m.k)) return
  const x = await vscode.window.showWarningMessage(`${quem.frase(onde, m)}. A troca foi feita fora do CRAUDE.`, 'Desfazer', 'Está certo')
  if (x) return (largou() ? janela.app : module.exports)[x === 'Desfazer' ? 'desfaz' : 'certo'](m.k)
}
async function acompanha(e) {
  const { cfg, c, agora, antes, t, quer = antes.email, onde = 'a ' + c.nome, tem = {}, troca } = e
  entrando.set(cfg, e)
  quem.espera(dir(), cfg, troca ? quer : '')
  if (!t.exitStatus) await new Promise(ok => { e.fio = vscode.window.onDidCloseTerminal(x => x === t && (e.fio.dispose(), ok())) })
  const a = acesso.le(await chat.cli(cfg, ['auth', 'status']))
  if (largou()) return
  entrando.delete(cfg)
  const tinha = antes.plano && (logins.get(cfg) || {}).dentro !== false
  logins.set(cfg, a)
  const depois = login(cfg), { showWarningMessage, showInformationMessage } = vscode.window
  const fora = !depois.plano || (a && !a.dentro)
  const parou = troca ? fora || (depois.id === antes.id && (t.exitStatus || {}).code !== 0) : !a || acesso.falta(a, agora)
  const acertou = !parou && (!quer || quem.igual(depois.email, quer))
  quem[acertou && troca ? 'lembra' : 'larga'](dir(), cfg)
  if (!parou && !acertou) quem.digo(dir(), cfg, depois.email)
  chegou(troca && !parou && cfg)
  if (parou) return void showWarningMessage(!troca ? antes.plano ? `O login d${onde} não foi renovado. Tente de novo quando puder.` : 'O login não terminou. Tente de novo quando quiser.' : fora ? `A troca não terminou, e ${onde} está sem login.` : `Nada mudou: ${onde} continua com ${depois.email}.`)
  const espera = !tinha && chat.religa(cfg) ? ' A mensagem que esperava voltou para a caixa: envie de novo.' : ''
  const ja2 = depois.id !== antes.id && tem[depois.id]
  if (acertou && !ja2) return void showInformationMessage(`Pronto, ${onde} agora está com ${depois.email}.${a && a.fim ? ` Vale até ${acesso.dia(a.fim)}.` : ''}${troca && cfg !== BASE && oficialSegue(antes) ? ` ${oficialSegue(antes)}` : ''}${espera}`)
  const txt = [!acertou && `O navegador entrou com ${depois.email}, e não com ${quer}.`, ja2 && `${depois.email} já está n${ja2}, e as duas dividem um limite só.`, !acertou && 'Para corrigir, use "trocar de conta" na página de login.']
  const x = await showWarningMessage(txt.filter(Boolean).join(' '), 'Tentar de novo', 'Deixar assim')
  if (x === 'Deixar assim') quem.lembra(dir(), cfg), ja()
  else if (x) return (largou() ? janela.app : module.exports).trocar(cfg, acertou ? undefined : quer)
}

function saldos() {
  if (opcao('readLimits') === false || !estado || !estado.contas || !estado.mapa) return
  const l = Object.values(estado.contas).filter(c => c.chave && !c.saiu).map(c => ({ id: c.id, cfg: varias.pastaDe(estado.mapa, c.id), vivo: c.min > 0 || c.agentes.some(a => a.roda) }))
  saldo.passo(dir(), l.filter(c => c.cfg), Date.now() / 1000).then(novo => novo && ja()).catch(e => console.error('craude', e))
}

async function vigia() {
  const quer = opcao('notices') !== 'off'
  if (!quer && !vscode.casa && ![view, solto].some(v => v && v.visible)) return barra.hide(), ouveX()
  atualiza()
  saldos()
  const todas = conversas()
  if (quer) for (const m of mudaram()) if (quem.digo(dir(), m.cfg, m.para)) avisaTroca(m).catch(naoDeu)
  if (estado && estado.mapa && (Date.now() - loginEm > LOGIN_MS || (Date.now() - loginEm > 20000 && pastasNossas().some(p => logins.get(p) === undefined || (deQuem.get(p) || login(p).id) !== login(p).id)))) olhaLogins().catch(e => console.error('craude', e))
  const dona = new Map(Object.entries((estado && estado.contas) || {}).flatMap(([id, c]) => c.agentes.map(a => [a.sid, id])))
  const ajuda = new Set(todas.filter(c => c.tipo === 'ajudante' && c.roda).map(c => c.sid))
  const oficial = ((((vscode.window.tabGroups || {}).activeTabGroup || {}).activeTab || {}).input || {}).viewType || ''
  const l = [...new Map(todas.filter(c => c.tipo === 'conversa' && c.pid).map(c => [c.sid, c])).values()].map(c => ({
    sid: c.sid, conta: dona.get(c.sid), pid: c.pid, nome: c.nome, estado: c.espera ? 'espera' : c.roda || ajuda.has(c.sid) || c.cinzas ? 'roda' : 'parada',
    vendo: chat.vendo(c.sid) || (c.entry === 'claude-vscode' && vscode.window.state.focused && /claude/i.test(oficial)),
  }))
  const esperam = l.filter(c => c.estado === 'espera')
  if (view) view.badge = esperam.length ? { value: esperam.length, tooltip: esperam.length === 1 ? `${esperam[0].nome} espera você` : `${esperam.length} conversas esperam você` } : undefined
  if (!quer && !vscode.casa) return barra.hide()
  if (quer) for (const c of avisos.olha(l, Date.now() / 1000)) avisa(c).catch(e => console.error('craude', e))
  const daqui = []
  for (const c of [...esperam, ...l.filter(x => avisos.novo(x.sid))]) if (!c.vendo && (await chat.daqui(c.pid))) daqui.push(c)
  proxima = daqui[0]
  if (!proxima) return barra.hide()
  const n = daqui.filter(c => c.estado === proxima.estado).length
  const pede = proxima.estado === 'espera'
  const nome = (proxima.nome || 'Uma conversa').slice(0, 40)
  barra.text = pede ? `$(bell-dot) ${n > 1 ? `${n} conversas esperam você` : `${nome} espera você`}` : `$(check) ${n > 1 ? `${n} conversas terminaram` : `${nome} terminou`}`
  barra.tooltip = n > 1 ? `Abrir a primeira: ${proxima.nome}` : 'Abrir'
  barra.backgroundColor = pede ? new vscode.ThemeColor('statusBarItem.warningBackground') : undefined
  barra.show()
}

let dito = ''
let ditoEm = 0
let passouEm = 0
function passo() {
  if (!tela() || !tela().visible) return
  passouEm = Date.now()
  try {
    atualiza()
    const eu = { login: estado && estado.mapa ? Object.fromEntries(nossas().map(c => [c.id, semLogin(c.id)]).filter(x => x[1]).map(([id, p]) => [id, acesso.falta(logins.get(p), Date.now() / 1000)])) : {}, cfg: conta(), cwd: pasta(), pasta: pastas.outra(), sid: chat.naFrente(), nova: contaNova().id, gosto: gosto.le(dir()), assinando: assina.assinando(), parou: assina.parou(), solto: !!solto, topo: noTopo(), podeFora }
    const g = !semGoogle() ? antigravity.olha(dir()) : antigravity.acha().length && { fora: true }
    if (g) eu.gemini = g
    if (g && !g.velha && !g.fora) contaDoGoogle()
    const x = !semCodex() ? codex.olha(dir()) : codex.acha().length && { fora: true }
    if (x) eu.codex = x
    if (ajudas.pode(x)) contaDaOpenai()
    eu.conectores = conecta.estado()
    const l = varias.livres(lido(), lido().mapa[eu.cfg])
    if (estado && estado.contas) Object.assign(eu, { emails: Object.fromEntries(nossas().map(c => [c.id, varias.pastaDe(estado.mapa, c.id)]).filter(x => x[1]).map(([id, p]) => [id, login(p).email])), mudou: mudaram().map(m => ({ k: m.k, txt: quem.frase(quem.fala(estado, m.cfg), m) })) })
    Object.assign(eu, { livres: l.map(c => c.id), primeira: (varias.daVez(lido()) || varias.primeira(l, Date.now() / 1000) || {}).id })
    const perto = vscode.casa ? Object.entries(vscode.casa.recentes()).map(([cfg, l]) => [cfg + '|' + eu.cwd, l])
      : Object.entries((estado && estado.recentes) || {}).filter(([q]) => [eu.cwd, (eu.pasta || {}).cwd].some(p => q.endsWith('|' + p)))
    const daqui = estado && estado.recentes && { ...estado, recentes: Object.fromEntries(perto) }
    for (const c of Object.values((estado && estado.contas) || {})) for (const a of c.agentes) if (a.tipo !== 'conversa') a.x = cancela.marca(a, comoCortar(a))
    const m = { estado: daqui || estado, eu, nova: versaoNova(), trocando }
    const h = JSON.stringify({ ...m, estado: { ...m.estado, t: 0 } })
    if (h === dito && Date.now() - ditoEm < 30000) return
    dito = h
    ditoEm = Date.now()
    tela().webview.postMessage({ ...m, lugar: janela.lugar })
  } catch (err) {
    falha(err)
  }
}

const muda = () => (ja(), chat.acorda(), chat.contaAjudas())

function chegou(cfg) {
  const g = gosto.le(dir()), ids = cfg ? [login(cfg).id, lido().mapa[cfg]] : []
  if ((g.fora || []).some(id => ids.includes(id))) gosto.grava(dir(), { ...g, fora: g.fora.filter(id => !ids.includes(id)) })
  if (cfg && login(cfg).chave) saldo.esquece(dir(), login(cfg).id)
  ja()
  saldos()
}

const dasContas = () => [conta(), ...(opcao('configDirs') || [])]
async function adiciona(q, de) {
  if (!q && !de && (await assina.retoma(vscode, chat, dasContas(), chegou))) return
  if (!q && !de && !assina.assinando() && !assina.parou()) {
    de = await outraConta.escolhe(vscode, dir(), id => (id === 'codex' ? semCodex() : semGoogle()))
    if (!de) return
    if (largou()) return janela.app.adiciona(undefined, de)
  }
  if (de === 'deepseek') return deepseek.poe(vscode, { mostra: chegou, abre: nele })
  if (outraConta.OUTRAS[de]) return outraConta.poe(de, vscode, { dir: dir(), mostra: ja, vale: () => !largou(), volta: id => { const g = gosto.le(dir()); if ((g.some || []).includes(id)) gosto.grava(dir(), { ...g, some: g.some.filter(x => x !== id) }), muda() } })
  const nome = q || (await assina.pergunta(vscode, dasContas()))
  if (nome) return largou() ? janela.app.adiciona(nome) : assina.assina(nome, vscode, chat, dasContas(), chegou)
}
const nele = cfg => abrir(undefined, undefined, undefined, cfg)
const naoDeu = e => void vscode.window.showErrorMessage('CRAUDE: ' + e.message)

const comKits = path.join(__dirname, 'kits.js')
const conecta = conectores.cria({ vscode, dir, como: chat.comoAbrir, ambiente: () => opcao('environment') || {}, mostra: passo, vale: () => !largou(), kits: fs.existsSync(comKits) ? require(comKits) : undefined })
function abreConectores(cfg, cwd) {
  conecta.abre(typeof cfg === 'string' ? cfg : conta(), typeof cwd === 'string' ? cwd : pasta())
  return solto ? solto.reveal(solto.viewColumn) : vscode.commands.executeCommand('craude.painel.focus')
}

function ja() {
  if (largou()) return
  anota()
  lidoEm = 0
  passo()
}

const falha = err => tela() && ((dito = ''), tela().webview.postMessage({ erro: String(err.message) }))

function html(webview, uri) {
  const f = n => webview.asWebviewUri(vscode.Uri.joinPath(uri, 'media', n))
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource}">
<link rel="stylesheet" href="${f('painel.css')}"><link rel="stylesheet" href="${f('conectores.css')}"></head>${edicao.corpo()}<main id="p"></main><script src="${f('desenhos.js')}"></script><script src="${f('painel.js')}"></script><script src="${f('conectores.js')}"></script></body></html>`
}

const ouvidos = new Map()
function largaTela(v) {
  for (const d of ouvidos.get(v) || []) if (d && d.dispose) d.dispose()
  ouvidos.delete(v)
  if (view === v) view = undefined
  if (solto === v) solto = undefined
  if (!ouvidos.size) clearInterval(relogio)
}
const mostra = v => (v === tela() ? ((dito = ''), passo()) : v.webview.postMessage({ fora: true }))
function escuta(v) {
  const { extensionUri } = meu
  const l = []
  ouvidos.set(v, l)
  v.webview.options = { enableScripts: true, localResourceRoots: [vscode.Uri.joinPath(extensionUri, 'media')] }
  l.push(v.webview.onDidReceiveMessage(m => {
    if (m.tipo === 'pronto') mostra(v)
    else if (m.tipo === 'lugar') v === tela() && (janela.lugar = m.lugar)
    else if (m.tipo === 'solta') desprende()
    else if (m.tipo === 'lado') prende()
    else if (m.tipo === 'nova') m.perto ? escolhe(lugar(m.perto, m.conta).cwd)   : outraConta.OUTRAS[m.conta] ? conversaDe(m.conta) : m.conta ? abrir(undefined, m.conta) : escolhe()
    else if (m.tipo === 'pasta') pastas.pergunta(vscode).then(ja, falha)
    else if (m.tipo === 'gosto') gosto.grava(dir(), m.gosto), muda()
    else if (m.tipo === 'assina') adiciona(undefined, m.qual).catch(naoDeu)
    else if (m.tipo === 'entra') entrar(m.conta)
    else if (m.tipo === 'troca') trocar(m.conta).catch(naoDeu)
    else if (m.tipo === 'credito') vscode.env.openExternal(vscode.Uri.parse(deepseek.CREDITO))
    else if (m.tipo === 'desfaz') desfaz(m.pasta).catch(naoDeu)
    else if (m.tipo === 'certo') certo(m.pasta)
    else if (m.tipo === 'atualiza') atualizaVersao()
    else if (m.tipo === 'abrefora') abreFora()
    else if (m.tipo === 'corta') corta(m.id)
    else if (m.tipo === 'conectores') m.faz === 'abre' ? conecta.abre((m.conta && varias.pastaDe(lido().mapa, m.conta)) || conta(), pasta()) : conecta.faz(m)
    else if (m.tipo === 'fecha') fecha(m.sid, m.conta)
    else if (m.tipo === 'ir') irPara(m.sid, m.conta)
  }))
  l.push(v === solto ? v.onDidChangeViewState(passo) : v.onDidChangeVisibility(passo))
  l.push(v.onDidDispose(() => {
    largaTela(v)
    if (janela.solto !== v) return
    janela.solto = undefined
    if (view) mostra(view)
  }))
  v.webview.html = html(v.webview, extensionUri)
  clearInterval(relogio)
  relogio = setInterval(() => Date.now() - passouEm > PERIODO_MS - 300 && passo(), PERIODO_MS)
}

function painel(v) {
  if (view) largaTela(view)
  escuta((view = v))
}

const SOLTO = 'craude.painelSolto'
function poeSolto(p) {
  janela.solto = solto = p
  p.iconPath = vscode.Uri.joinPath(meu.extensionUri, 'media', 'icone.svg')
  escuta(p)
  if (view) mostra(view)
}
const naVez = () => (((vscode.window.tabGroups.activeTabGroup || {}).activeTab || {}).input || {}).viewType || ''
async function desprende() {
  if (solto) return solto.reveal(solto.viewColumn)
  poeSolto(vscode.window.createWebviewPanel(SOLTO, 'CRAUDE', vscode.ViewColumn.Active))
  for (let i = 0; i < 40 && !naVez().endsWith(SOLTO); i++) await new Promise(r => setTimeout(r, 50))
  if (naVez().endsWith(SOLTO)) await vscode.commands.executeCommand('workbench.action.moveEditorToNewWindow').then(undefined, () => {})
}
function prende() {
  if (solto) solto.dispose()
  return vscode.commands.executeCommand('craude.painel.focus')
}

const CABEM = (require('../package.json').contributes || {}).configurationDefaults || {}
const PRECISAM = 'abasPrecisam'
const outras = g => (g.get(PRECISAM) || []).filter(p => p !== process.pid && vivo(p))
async function abasCabem(g, cabem = CABEM) {
  if (!g || vscode.casa) return
  const cfg = vscode.workspace.getConfiguration()
  const escritas = { ...g.get('abasEscritas') }
  const delas = outras(g)
  let precisa = false
  for (const [k, nosso] of Object.entries(cabem)) {
    try {
      const i = cfg.inspect(k) || {}
      const vale = i.defaultValue === nosso
      if (vale && k in escritas && !delas.length) {
        if (i.globalValue === escritas[k]) await cfg.update(k, undefined, vscode.ConfigurationTarget.Global)
        delete escritas[k]
      } else if (edicao.completa && !vale && !(k in escritas) && !Object.entries(i).some(([n, v]) => /^(global|workspace).*Value$/.test(n) && v !== undefined)) {
        await cfg.update(k, nosso, vscode.ConfigurationTarget.Global)
        escritas[k] = nosso
      }
      precisa = precisa || (!vale && k in escritas)
    } catch (e) {
      console.error('craude', e)
    }
  }
  await g.update('abasEscritas', escritas)
  await g.update(PRECISAM, precisa ? [...delas, process.pid] : delas)
}

let meu
function comeca(j, herda) {
  janela = j
  fios = []
  const uri = j.pasta === j.inicial ? j.context.extensionUri : vscode.Uri.joinPath(j.context.extensionUri, '..', path.basename(j.pasta))
  meu = Object.create(j.context, { extensionUri: { value: uri }, extensionPath: { value: j.pasta }, subscriptions: { value: fios } })
  const liga = d => fios.push(d)
  if (herda) {
    editada = herda.editada
    loginEm = herda.loginEm
    avisos.sabe = new Map(structuredClone(herda.avisos))
    for (const [p, a] of herda.logins) logins.set(p, a)
  } else olhaPasta(vscode.window.activeTextEditor)
  pastas.ativa(meu, () => ({ propria: pasta(), abertas: (vscode.workspace.workspaceFolders || [{ uri: { fsPath: pasta() } }]).map(w => w.uri.fsPath), conversas: [...conversas(), ...(vscode.casa ? Object.values(vscode.casa.recentes()).flat() : [])].map(c => c.cwd), recentes: (estado && estado.recentes) || {}, app: !!vscode.casa }))
  chat.ativa(meu, sid => conversas().find(c => c.sid === sid && c.tipo !== 'ajudante'), consumo, { ajudaFora, ajudaNao, dados: dir, le: sid => contexto.le(dir(), sid), outra: cfg => (estado && estado.contas ? varias.outra(estado, estado.mapa[cfg], Date.now() / 1000) : null), vazia: cfg => (varias.vazia(lido(), cfg) ? pastaNova() : undefined), leitura: () => (opcao('readLimits') === false || (opcao('externalCollector') || []).length ? null : pastaLeitura(dir())), grava: (sid, n) => contexto.grava(dir(), sid, n), abrindo: () => path.join(dir(), 'abrindo') }, ja, herda ? [] : abas.deixadas(path.dirname(minha()), pasta(), vscode.casa && 'app'), herda && herda.chat, () => abas.emUso(path.dirname(minha()), minha()), () => vscode.window.createTerminal({ name: 'Terminal', location: 1 }))
  const faxina = setTimeout(() => {
    const dias = [conta(), ...(opcao('configDirs') || [])].map(c => Number((json(path.join(limpa(c), 'settings.json')) || {}).cleanupPeriodDays) || 0)
    limpaDisco({ ...chat.pastas(), dias: Math.max(...dias), notas: path.dirname(minha()), contas: [...new Set([conta(), ...(opcao('configDirs') || []).map(limpa), ...Object.keys(lido().mapa)])] }).catch(x => console.error('craude', x))
  }, 60000)
  liga({ dispose: () => clearTimeout(faxina) })
  liga((barra = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, -10)))
  barra.command = 'craude.proxima'
  const nomes = setInterval(() => { for (const f of [batiza, devolve]) f().catch(e => console.error('craude', e)) }, 30000)
  liga({ dispose: () => clearInterval(nomes) })
  const olho = setInterval(() => vigia().catch(e => console.error('craude', e)), PERIODO_MS)
  liga({ dispose: () => clearInterval(olho) })
  liga(vscode.window.tabGroups.onDidChangeTabs(e => [...e.opened, ...e.closed, ...e.changed].some(t => t.input && /claudeVSCodePanel|craude\.conversa/.test(t.input.viewType || '')) && ja()))
  liga({ dispose: abas.vigia(dir(), minha(), () => ((lidoEm = 0), passo(), chat.acorda())) })
  liga(vscode.window.onDidChangeActiveTextEditor(olhaPasta))
  liga(vscode.commands.registerCommand('craude.proxima', () => (proxima ? irPara(proxima.sid, proxima.conta) : vscode.window.showInformationMessage('Nenhuma conversa espera você.'))))
  liga(vscode.commands.registerCommand('craude.nova', q => escolhe(typeof q === 'string' ? q : undefined)))
  liga(vscode.commands.registerCommand('craude.entrar', q => entrar(typeof q === 'string' ? q : undefined)))
  liga(vscode.commands.registerCommand('craude.assinatura', () => adiciona().catch(naoDeu)))
  liga(vscode.commands.registerCommand('craude.calaAviso', () => (gosto.cala(dir(), 'aviso'), muda())))
  liga(vscode.commands.registerCommand('craude.corta', corta))
  liga(vscode.commands.registerCommand('craude.conectores', abreConectores))
  liga(vscode.commands.registerCommand('craude.ir', (sid, cfg, lista, cwd) => (lista ? irPara(sid, lido().mapa[cfg], cwd, cfg) : chat.abre({ ...lugar(sid, lido().mapa[cfg], cwd, cfg), sid }))))
  for (const q of ['compacto', 'daltonico', 'voz']) liga(vscode.commands.registerCommand('craude.' + q, () => (gosto.troca(dir(), q), contas1.clear(), muda())))
  liga(vscode.commands.registerCommand('craude.soltar', desprende))
  liga(vscode.commands.registerCommand('craude.voltar', prende))
  liga(vscode.commands.registerCommand('craude.fora', abreFora))
  if ((podeFora = !vscode.casa && !!instalado && instalado.pode((vscode.env || {}).remoteName))) vscode.commands.executeCommand('setContext', 'craude.podeFora', true)
  if (!vscode.casa && instalado) instalado.pede(meu.extensionPath).catch(e => console.error('craude: app', e.message))
  liga(vscode.window.registerWebviewPanelSerializer(SOLTO, {
    async deserializeWebviewPanel(p, lugar) {
      if (solto) return p.dispose()
      janela.lugar = lugar
      poeSolto(p)
    },
  }))
  if (!herda) assina.retoma(vscode, chat, dasContas(), chegou).catch(naoDeu)
  abasCabem(j.context.globalState).catch(e => console.error('craude', e))
  if (!herda) return
  const velhas = setTimeout(() => esqueceVelhas(j.pasta, j.inicial), 15000)
  liga({ dispose: () => clearTimeout(velhas) })
  if (j.view) painel(j.view)
  if (j.solto) poeSolto(j.solto)
  for (const { fio, ...e } of herda.entrando) acompanha(e).catch(x => console.error('craude', x))
  if (herda.assina) assina.segue(herda.assina, vscode, chat, dasContas(), chegou).catch(naoDeu)
  if (herda.lider) Promise.resolve(mede()).catch(falha)
}

const ocupada = () => chat.ocupada()
const junta = () => ({ chat: chat.junta(), editada, avisos: [...avisos.sabe], logins: [...logins], loginEm: perguntando ? 0 : loginEm,   entrando: [...entrando.values()], assina: assina.junta(), lider: !!medidor && !!medidor.rodando })

function solta() {
  for (const e of entrando.values()) fios.push(e.fio)
  entrando.clear()
  assina.solta()
  outraConta.solta()
  conecta.solta()
  for (const d of fios.splice(0)) {
    try {
      if (d && d.dispose) d.dispose()
    } catch (e) {
      console.error('craude', e)
    }
  }
  for (const v of [...ouvidos.keys()]) largaTela(v)
  para()
}

function para() {
  clearInterval(relogio)
  if (janela && !vscode.casa && saiu(janela.pasta)) chat.vaiEmbora()
  if (medidor) medidor.para()
  medidor = undefined
  const g = janela && janela.context.globalState
  return g && g.update(PRECISAM, outras(g))
}

module.exports = { passa: PASSA, vscode, comeca, junta, ocupada, painel, para, solta, abasCabem, abrir, adiciona, certo, desfaz, entrar, fecha, irPara, ja, olhaLogins, trocar, vigia }
