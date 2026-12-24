const fs = require('fs')
const path = require('path')
const vscode = require('vscode')
const { cauda } = require('./comandos')
const { limpa, registro, texto } = require('./leitor')

const avisa = m => vscode.window.showWarningMessage('CRAUDE: ' + m)
const espera = ms => new Promise(r => setTimeout(r, ms))
const MENU_MS = 500
const plano = s => s.replace(/\s+/g, ' ').trim()

const COLADO = /\s*<pasted_content id="[^"]*">\n([\s\S]*?)\n<\/pasted_content id="[^"]*">\s*/g
const semMarca = t => t.replace(COLADO, (_, c) => c)
const naCaixa = t => plano(t.replace(COLADO, (_, c) => `[Pasted text${c.includes('\n') ? ` +${c.split('\n').length - 1} lines` : ''}]`)).replace(/(Image|Pasted text) #\d+/g, '$1')

function quantos(l, uuid, inicio) {
  const k = l.pontos.findIndex(p => p.uuid === uuid)
  const s = l.pontos.slice(k)
  if (k < 0 || !s.every(p => p.certo)) return undefined
  const u = l.itens.at(-1)
  return s.length - (u && u.uuid && u.uuid === s.at(-1).uuid && s.at(-1).t > inicio ? 1 : 0)
}

function escrita(c, uuid) {
  const l = fs.readFileSync(c.leitor.arq, 'utf8').split('\n').find(x => x.includes(`"uuid":"${uuid}"`))
  return limpa(texto(JSON.parse(l).message.content))
}

function apagado(c, desde) {
  try {
    return cauda(c.cfg).filter(o => o.sessionId === c.sid && o.timestamp >= desde && o.display !== '/rewind').map(o => o.display).at(-1)
  } catch {
    return undefined
  }
}

const le = arq => {
  try {
    return fs.readFileSync(arq)
  } catch {
    return null
  }
}

const reg = c => registro(c.cfg, c.pid) || {}
const aberta = c => reg(c).waitingFor === 'dialog open'

async function pelaLista(c, uuid, txt) {
  const lista = () => aberta(c)
  const livre = () => reg(c).status === 'idle'
  const n = quantos(c.leitor, uuid, reg(c).startedAt || 0)
  if (n === 0) return 'sim'
  if (!n || !livre()) return 'nada'
  const tecla = (t, ms) => (c.term.sendText(t, false), espera(ms))
  const abre = async () => {
    await c.comando('/rewind')
    if (!(await c.ate(lista, 4000))) return false
    await espera(150)
    await tecla('\x1b[A'.repeat(n), 150)
    await tecla('\r', MENU_MS)
    return lista()
  }
  const ultima = async (k, ms) => {
    if (!(await abre())) return undefined
    await tecla(k, 0)
    if (await c.ate(livre, ms)) return false
    await tecla('\x1b', 100)
    return (await c.ate(livre, 1500)) || undefined
  }
  const seis = await ultima('6', 1200)
  const op = seis ? '2' : seis === false && (await ultima('4', 300)) ? '1' : ''
  const arqs = [...new Set(c.leitor.itens.filter(i => i.grupo === 'edição' && i.det).map(i => i.det))].map(a => [a, le(a)])
  const desde = Date.now()
  if (!op || !(await abre())) return 'nada'
  await tecla(op, 0)
  const fechou = await c.ate(livre, 8000)
  for (const [a, era] of arqs) if (era && !era.equals(le(a) || Buffer.alloc(0))) fs.writeFileSync(a, era)
  if (!fechou) return 'errou'
  await espera(300)
  await tecla('\x1b', 150)
  await tecla('\x1b', 150)
  let voltou
  await c.ate(() => lista() || (voltou = apagado(c, desde)) !== undefined, 2500)
  return voltou !== undefined && naCaixa(voltou) === naCaixa(txt) ? 'sim' : 'errou'
}

async function pelaPessoa(c, foi, porque) {
  if (foi === 'errou') {
    if (c.leitor.volta) c.leitor.solta()
    c.aplicando = c.reabre().finally(() => (c.aplicando = undefined))
    await c.aplicando
    if (!c.term || !c.pid) return
  }
  for (let n = 0; n < 3 && aberta(c); n++) {
    c.term.sendText('\x1b', false)
    await espera(400)
  }
  await c.comando('/rewind')
  c.sobra = 2 * (Math.max(...c.leitor.itens.map(i => (i.k === 'voce' ? i.txt.split('\n').length : 1))) + 1)
  await c.ate(() => aberta(c), 3000)
  c.mostraTerminal()
  avisa(`não deu para ter certeza de qual é essa mensagem na lista do Claude, então a conversa ficou como estava.${porque} Escolha a mensagem no terminal e depois "Restore conversation". Se ela não aparecer lá, o Claude não consegue mais voltar até ela.`)
}

async function conversa(c, uuid, porque = '') {
  const i = c.leitor.itens.find(x => x.uuid === uuid)
  if (!i) return true
  const txt = escrita(c, uuid)
  const foi = await pelaLista(c, uuid, txt)
  if (foi !== 'sim') return pelaPessoa(c, foi, porque).then(() => true)
  c.leitor.voltaPara(uuid, c.pid)
  c.leitor.recado = 'Você voltou para cá. O que veio depois sai de vez quando você mandar a próxima mensagem.'
  const imgs = i.imgs ? fotos(c, uuid) : []
  c.devolve({ txt: semMarca(txt).replace(/\[Image #\d+\]\s*/g, '') })
  for (const arq of imgs) c.anexou(arq)
  return true
}

async function refaz(c) {
  const { uuid } = c.leitor.volta
  c.leitor.solta()
  const i = c.leitor.itens.find(x => x.uuid === uuid)
  c.voltando = !!i
  const foi = i ? await pelaLista(c, uuid, escrita(c, uuid)).finally(() => (c.voltando = false)) : 'nada'
  if (foi !== 'sim') {
    await pelaPessoa(c, foi, ' Sua mensagem voltou para a caixa.')
    return false
  }
  c.leitor.voltaPara(uuid, c.pid)
  return true
}

function fotos(c, uuid) {
  const l = fs.readFileSync(c.leitor.arq, 'utf8').split('\n').find(x => x.includes(`"parentUuid":"${uuid}"`) && x.includes('[Image: source: '))
  return l ? [...new Set([...l.matchAll(/\[Image: source: ([^\]"]+)\]/g)].map(m => JSON.parse(`"${m[1]}"`)))].filter(a => fs.existsSync(a)) : []
}

async function volta(c, { uuid, oque }, cli) {
  c.passo()
  const i = c.leitor.itens.find(x => x.uuid === uuid)
  if (!i || !['idle', 'parada'].includes(c.status) || c.pendentes || c.aplicando || c.ligando) return void avisa('espere o Claude terminar para voltar.')
  if (oque !== 'conversa') {
    let saiu = ''
    const flags = ['-p', '--resume', c.sid, '--rewind-files', uuid, '--no-session-persistence']
    c.aplicando = cli(c.cfg, flags, { cwd: c.cwd, mais: { CLAUDE_CODE_ENABLE_SDK_FILE_CHECKPOINTING: 'true' } }).then(s => (saiu = s)).finally(() => (c.aplicando = undefined))
    await c.aplicando
    if (!saiu.includes('Files rewound')) return void avisa('os arquivos não voltaram. O Claude não tem mais a cópia deles daquele momento. Nada mudou.')
    c.leitor.recado = 'Os arquivos voltaram a ser como eram antes daquela mensagem.'
  }
  if (oque !== 'arquivos') await c.noLugar(() => conversa(c, uuid, oque === 'tudo' ? ' Os arquivos já voltaram.' : ''))
  c.passo()
}

module.exports = { naCaixa, quantos, refaz, semMarca, volta }
