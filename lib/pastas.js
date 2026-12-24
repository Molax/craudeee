const crypto = require('crypto')
const fs = require('fs')
const os = require('os')
const path = require('path')

const MAX = 6
const memoria = {}
let guarda = { get: k => memoria[k], update: (k, v) => (memoria[k] = v) }
let janela = () => ({ propria: os.homedir(), abertas: [os.homedir()], conversas: [], recentes: {} })

function ativa(context, sabe) {
  guarda = context.workspaceState || guarda
  janela = sabe
}

const chave = p => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
const igual = (a, b) => chave(a) === chave(b)
function existe(p) {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}
const nome = p => (igual(p, os.homedir()) ? 'Pasta pessoal' : path.basename(p) || p)
function onde(p) {
  const casa = path.relative(os.homedir(), p)
  const dela = casa && !casa.startsWith('..') && !path.isAbsolute(casa)
  const acima = path.dirname(dela ? casa : p)
  if (acima === '.') return 'Pasta pessoal'
  const l = acima.split(path.sep).filter(Boolean)
  return l.length > 2 ? ['…', ...l.slice(-2)].join(path.sep) : acima
}

function lista(atual) {
  const { propria, abertas, conversas, recentes, app } = janela()
  const quando = {}
  for (const [q, l] of Object.entries(recentes)) {
    const p = q.slice(q.indexOf('|') + 1)
    quando[p] = Math.max(quando[p] || 0, ...l.map(x => x.t))
  }
  const saem = new Map()
  for (const p of [atual, propria, ...(guarda.get('pastas') || []), ...abertas, ...conversas, ...Object.keys(quando).sort((a, b) => quando[b] - quando[a])]) {
    if (saem.size === MAX) break
    if (p && !saem.has(chave(p)) && existe(p)) saem.set(chave(p), { cwd: p, nome: nome(p), onde: onde(p), lado: igual(p, propria) && !app ? 'desta janela' : '' })
  }
  return [...saem.values()]
}

function proxima() {
  const p = guarda.get('pasta')
  return p && existe(p) ? p : janela().propria
}
function outra() {
  const p = proxima()
  return igual(p, janela().propria) ? undefined : { cwd: p, nome: nome(p) }
}
const deFora = cwd => !janela().abertas.some(p => igual(p, cwd))

function escolhe(p) {
  const { propria, abertas } = janela()
  guarda.update('pasta', abertas.length < 2 && igual(p, propria) ? undefined : p)
  guarda.update('pastas', [p, ...(guarda.get('pastas') || []).filter(x => !igual(x, p))].slice(0, MAX))
}

async function procura(vscode, perto) {
  const [u] = (await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, title: 'Escolher outra pasta', openLabel: 'Usar esta pasta', defaultUri: vscode.Uri.file(path.dirname(perto)) })) || []
  return u && u.fsPath
}

async function recebe(c, m, vscode, { abre, deixa }) {
  if (m.tipo === 'pastas') {
    try {
      c.posta({ t: 'pastas', lista: lista(c.cwd) })
    } catch (e) {
      console.error('craude', e)
      c.posta({ t: 'pastas', erro: true })
    }
    return false
  }
  const cwd = m.cwd || (await procura(vscode, c.cwd))
  if (!cwd) return false
  if (!existe(cwd)) return void vscode.window.showWarningMessage('Essa pasta não existe mais.')
  if (!(await deixa(c.cfg, cwd))) return false
  escolhe(cwd)
  const la = c.vazia() ? c : abre({ cfg: c.cfg, cwd, sid: crypto.randomUUID(), nova: true })
  if (la === c && !igual(cwd, c.cwd)) c.mudaPasta(cwd)
  la.confere()
  return true
}

async function pergunta(vscode) {
  const q = await vscode.window.showQuickPick([...lista(proxima()).map((p, i) => ({ label: `$(folder) ${p.nome}`, description: i ? p.lado : 'usada agora', detail: p.onde, cwd: p.cwd })), { label: '$(folder-opened) Escolher outra pasta…' }], { placeHolder: 'As próximas conversas nascem em qual pasta?' })
  const cwd = q && (q.cwd || (await procura(vscode, proxima())))
  if (cwd) escolhe(cwd)
}

module.exports = { ativa, chave, deFora, lista, nome, onde, outra, pergunta, proxima, recebe }
