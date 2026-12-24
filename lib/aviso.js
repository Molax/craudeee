const cp = require('child_process')
const fs = require('fs')
const path = require('path')

const FIRME = 2
const MIN_S = 10
const SOME_S = 60

class Avisos {
  constructor() {
    this.sabe = new Map()
  }

  olha(l, agora) {
    const sai = []
    for (const c of l) {
      const a = this.sabe.get(c.sid)
      if (!a) {
        this.sabe.set(c.sid, { dito: c.estado, desde: c.estado === 'roda' ? agora : 0, visto: agora })
        continue
      }
      a.visto = agora
      if (c.vendo) a.novo = false
      if (c.estado === 'roda') {
        Object.assign(a, { dito: 'roda', vem: undefined, novo: false, desde: a.desde || agora })
        continue
      }
      if (c.estado === a.dito) {
        a.vem = undefined
        continue
      }
      a.vezes = a.vem === c.estado ? a.vezes + 1 : 1
      a.vem = c.estado
      if (a.vezes < FIRME) continue
      const durou = a.desde ? agora - a.desde : 0
      a.dito = c.estado
      a.vem = undefined
      if (c.estado === 'parada') a.desde = 0
      if (c.vendo || (c.estado === 'parada' && durou < MIN_S)) continue
      a.novo = c.estado === 'parada'
      sai.push(c)
    }
    for (const [sid, a] of this.sabe) if (agora - a.visto > SOME_S) this.sabe.delete(sid)
    return sai
  }

  novo(sid) {
    return !!(this.sabe.get(sid) || {}).novo
  }

  esquece(sid) {
    const a = this.sabe.get(sid)
    if (a) a.novo = false
  }
}

const curta = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t)
const lisa = t => t.replace(/```[\s\S]*?(```|$)/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*(#+|[-*>]|\d+\.|\|)\s*/gm, '').replace(/[*_`|]/g, '')
const linhas = t => lisa(t).split('\n').map(l => l.trim()).filter(Boolean)

function frase(nome, estado, que) {
  const q = que || {}
  if (q.tipo === 'limite') return [`${nome} parou: o limite da conta acabou`, q.txt]
  const l = linhas(q.txt || '')
  if (estado === 'espera') return [`${nome} espera você`, curta(l.join(' '), 160)]
  if (q.tipo === 'erro') return [`${nome} parou por um erro`, curta(l[0] || '', 160)]
  if (q.tipo === 'pergunta') return [`${nome} tem uma pergunta`, curta(l.filter(x => x.includes('?')).pop() || '', 160)]
  const fecho = /^\W*pode fechar:\s*(sim|n[ãa]o)/im.exec(q.txt || '')
  return [!fecho ? `${nome} terminou` : /^s/i.test(fecho[1]) ? `${nome}: tarefa finalizada` : `${nome} ainda não terminou`, curta(l[0] || '', 160)]
}

const xml = t => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const roda = (prog, args) => new Promise(ok => cp.execFile(prog, args, { timeout: 15000, windowsHide: true }, e => ok(!e)))
const PS = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe'
async function ps1(nome, args, wsl) {
  let arq = path.join(__dirname, nome)
  if (wsl) arq = await new Promise(ok => cp.execFile('wslpath', ['-w', arq], (e, s) => ok(e ? '' : s.trim())))
  return !!arq && roda(wsl && fs.existsSync(PS) ? PS : 'powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', arq, ...args])
}

async function sistema(titulo, txt, onde, so = process.platform) {
  const wsl = onde.remoto === 'wsl'
  if (onde.remoto && !wsl) return false
  if (so === 'darwin') return roda('osascript', ['-e', 'on run a', '-e', 'display notification (item 2 of a) with title (item 1 of a) subtitle "CRAUDE"', '-e', 'end run', titulo, txt]).then(() => false)
  if (so !== 'win32' && !wsl) return roda('notify-send', ['-a', 'CRAUDE', titulo, txt])
  const app = { vscode: 'Microsoft.VisualStudioCode', 'vscode-insiders': 'Microsoft.VisualStudioCodeInsiders' }[onde.app] || ''
  const dados = {
    app, tag: onde.tag,
    xml: `<toast${onde.abre ? ` activationType="protocol" launch="${xml(onde.abre)}"` : ''}><visual><binding template="ToastGeneric"><text>${xml(titulo)}</text>${txt ? `<text>${xml(txt)}</text>` : ''}<text placement="attribution">CRAUDE</text></binding></visual><audio ${onde.som ? 'src="ms-winsoundevent:Notification.Default"' : 'silent="true"'}/></toast>`,
  }
  return ps1('aviso.ps1', [Buffer.from(JSON.stringify(dados)).toString('base64')], wsl)
}

function enderecoDaJanela(app, pasta, remoto, distro) {
  if (!pasta) return ''
  const p = encodeURI(pasta.replace(/\\/g, '/')).replace(/[?#]/g, encodeURIComponent)
  if (remoto === 'wsl') return distro ? `${app}://vscode-remote/wsl+${encodeURIComponent(distro)}${p}` : ''
  return `${app}://file${p.startsWith('/') ? '' : '/'}${p}`
}

module.exports = { Avisos, enderecoDaJanela, frase, ps1, sistema }
