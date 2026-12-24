const fs = require('fs')
const path = require('path')
const acesso = require('./acesso')
const { CASA, apelido, contas, doLar, login, nomeRuim, pastas } = require('./contas')
const { vivo } = require('./leitor')

let indo
const MARCA = '.craude'

const DO_CLI = /^(\.craude|\.claude\.json.*|\.last-.*|backups|cache|debug|logs|statsig|telemetry)$/
const vazia = (cfg, n) => !fs.existsSync(path.join(cfg, n)) || !fs.readdirSync(path.join(cfg, n)).length
const semNada = cfg => !login(cfg).plano && fs.readdirSync(cfg).every(n => DO_CLI.test(n) || (/^(projects|sessions)$/.test(n) && vazia(cfg, n)))

function desfaz(cfg) {
  try {
    if (semNada(cfg)) fs.rmSync(cfg, { recursive: true })
  } catch (e) {
    console.error('craude', e)
  }
}

const dono = cfg => {
  try {
    return Number(fs.readFileSync(path.join(cfg, MARCA), 'utf8'))
  } catch {
    return undefined
  }
}
const largada = cfg => {
  const d = dono(cfg)
  return d !== undefined && (d === process.pid ? !indo || indo.cfg !== cfg : !(d > 0 && vivo(d))) && vazia(cfg, 'projects')
}
const largadas = () => doLar().map(n => path.join(CASA, n)).filter(largada)

let parada
let olhei = 0
function parou() {
  if (parada || Date.now() - olhei > 60000) (olhei = Date.now()), (parada = largadas()[0])
  return parada && apelido(parada)
}

const mesma = (a, b) => a.plano && (a.id === b.id || (!!a.email && a.email.toLowerCase() === b.email.toLowerCase()))
const recusa = (nome, extras) => (largadas().some(p => apelido(p) === nome.trim().normalize('NFC')) ? '' : nomeRuim(nome, extras))

async function pergunta({ window }, extras) {
  if (indo) return void (indo.t && indo.t.show())
  const [meia] = largadas().map(apelido)
  const prompt = meia ? `O login da ${meia} parou no meio. Aperte Enter para continuar, ou dê outro nome.` : 'Dê um nome curto. Depois o navegador abre para você entrar.'
  const txt = await window.showInputBox({ title: 'Adicionar assinatura', prompt, value: meia, placeHolder: 'trabalho', validateInput: v => (v.trim() && recusa(v, extras)) || undefined })
  return (txt || '').trim().normalize('NFC')
}

async function assina(nome, v, chat, extras, mostra) {
  const ruim = recusa(nome, extras)
  if (ruim) return void v.window.showWarningMessage(ruim)
  const cfg = path.join(CASA, '.claude-' + nome)
  const antes = largadas()
  if (!antes.includes(cfg)) fs.mkdirSync(cfg, { mode: 0o700 })
  for (const p of antes) if (p !== cfg) desfaz(p)
  return segue({ nome, cfg }, v, chat, extras, mostra)
}

async function segue({ nome, cfg, t }, { window }, { cli, entra }, extras, mostra) {
  const e = (indo = { nome, cfg, t })
  const meu = () => indo === e
  try {
    const { por } = contas(extras)
    fs.writeFileSync(path.join(cfg, MARCA), String(process.pid))
    if (!t && !login(cfg).plano) e.t = entra(cfg, nome)
    mostra()
    if (e.t && !e.t.exitStatus) await new Promise(ok => { e.fio = window.onDidCloseTerminal(x => x === e.t && (e.fio.dispose(), ok())) })
    const a = acesso.le(await cli(cfg, ['auth', 'status']))
    if (!meu()) return
    const nova = login(cfg)
    if (!nova.plano || (a && !a.dentro)) {
      desfaz(cfg)
      if (nova.plano) fs.rmSync(path.join(cfg, MARCA), { force: true })
      return void window.showWarningMessage(`A conta ${nome} não foi adicionada, porque o login não terminou. Tente de novo quando quiser.`)
    }
    const onde = pastas(extras).find(p => p !== cfg && mesma(login(p), nova)), igual = onde && login(onde)
    if (igual) {
      await cli(cfg, ['auth', 'logout'])
      if (!meu()) return
      desfaz(cfg)
      mostra(onde)
      return void window.showWarningMessage(`A assinatura de ${nova.email} já está na lista${por[igual.id] && Object.keys(por).length > 1 ? `, com o nome ${por[igual.id].nome}` : ''}, então nada foi adicionado.`)
    }
    fs.mkdirSync(path.join(cfg, 'projects'), { recursive: true })
    fs.closeSync(fs.openSync(path.join(cfg, 'history.jsonl'), 'a', 0o600))
    fs.rmSync(path.join(cfg, MARCA), { force: true })
    mostra(cfg)
    window.showInformationMessage(`Pronto, a conta ${nome} entrou na lista.`)
  } catch (x) {
    if (!meu()) return
    desfaz(cfg)
    throw x
  } finally {
    if (meu()) (indo = undefined), (olhei = 0), mostra()
  }
}

async function retoma(v, chat, extras, mostra) {
  const cfg = !indo && largadas().find(p => login(p).plano)
  if (cfg) await segue({ nome: apelido(cfg), cfg }, v, chat, extras, mostra)
  return !!cfg
}

function solta() {
  if (indo && indo.fio) indo.fio.dispose()
  indo = undefined
}

module.exports = { assina, assinando: () => indo && indo.nome, junta: () => indo, parou, pergunta, retoma, segue, solta }
