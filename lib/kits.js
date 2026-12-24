const cp = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const vscode = require('vscode')
const { comoAbrir } = require('./chat')
const { BASE, json } = require('./contas')
const edicao = require('./edicao')
const { antiga } = require('./versao')

const WIN = process.platform === 'win32'
const PRAZOS = { olha: 15000, instala: 600000 }
const PLUGIN = 'servicenow-sdk@claude-plugins-official'
const SDK = '@servicenow/sdk'
const NODE_MIN = '20.18.0'
const SDK_MIN = '4.14.1'
const VAZIO = 60

function abre(cmd, args) {
  const [casca, a] = comoAbrir(args)
  return [casca, a.with(a.length - args.length - 1, cmd)]
}
const ambiente = () => ({ ...process.env, ...(vscode.workspace.getConfiguration('craude').get('environment') || {}) })

function roda(comando, { cfg = BASE, cwd = os.homedir(), prazo = PRAZOS.olha } = {}) {
  const env = { ...ambiente(), CLAUDE_CONFIG_DIR: cfg }
  if (cfg === BASE) delete env.CLAUDE_CONFIG_DIR
  return new Promise(ok => cp.execFile(...comando, { cwd, env, timeout: prazo, windowsHide: true, maxBuffer: 1e7 }, (e, out, erro) => ok({ cod: e ? (e.killed ? undefined : e.code) : 0, out: String(out), erro: String(erro) })).stdin.end())
}
const versao = txt => (/^v?(\d+\.\d+\.\d+)\S*\s*$/m.exec(txt) || [])[1]
const naoHa = cod => cod === 127 || cod === 9009

async function node() {
  const r = await roda(abre('node', ['--version']))
  return { v: versao(r.out), falta: naoHa(r.cod) || (WIN && r.cod === 1) }
}
async function sdk() {
  const r = await roda(abre('npx', ['--no-install', '--prefer-offline', SDK, '--version']))
  return { v: r.cod === 0 ? versao(r.out) : undefined, falta: /missing packages/.test(r.erro), semNpm: naoHa(r.cod) }
}
function sdkDoProjeto(cwd) {
  for (let p = cwd, antes; p && p !== antes; antes = p, p = path.dirname(p)) {
    const v = versao(String((json(path.join(p, 'node_modules', SDK, 'package.json')) || {}).version))
    if (v) return v
  }
}
async function plugin(cfg, cwd) {
  const { out } = await roda(comoAbrir(['plugin', 'list', '--json']), { cfg, cwd })
  try {
    const l = JSON.parse(out.slice(out.search(/^\[/m))).filter(p => p.id === PLUGIN && (!p.projectPath || p.projectPath === cwd))
    return l.some(p => p.enabled) ? 'ligado' : l.length ? 'desligado' : 'falta'
  } catch {
    return undefined
  }
}
function login() {
  try {
    return fs.statSync(path.join(ambiente().SN_SDK_CREDENTIALS_DIR || path.join(os.homedir(), '.now-sdk'), 'credentials.enc')).size > VAZIO
  } catch {
    return false
  }
}

const NAO_SEI = 'Não deu para saber agora. Tente de novo daqui a pouco.'

async function passos(cfg, cwd) {
  const [n, s, p] = await Promise.all([node(), sdk(), plugin(cfg, cwd)])
  const semNode = n.falta || s.semNpm, temNode = !semNode && !!n.v && !antiga(n.v, NODE_MIN)
  const doProjeto = sdkDoProjeto(cwd), v = doProjeto || s.v, temSdk = temNode && !!v && !antiga(v, SDK_MIN)
  const entrou = login()
  const passo = (id, nome, feito, diz, faz) => ({ id, nome, diz, feito, ...(faz && { faz }) })
  return [
    passo('node', 'Node.js', temNode, ...(temNode ? [`Versão ${n.v}.`] : semNode ? [`O programa que roda o SDK. Baixe a versão LTS no site, instale, feche e abra o ${vscode.casa ? 'CRAUDE' : edicao.editor(vscode)}.`, 'Abrir o site'] : n.v ? [`A versão ${n.v} é antiga: o SDK pede a ${NODE_MIN} ou mais nova.`, 'Abrir o site'] : [NAO_SEI])),
    passo('sdk', 'SDK da ServiceNow', temSdk, ...(!temNode ? ['Primeiro, o Node.js.'] : temSdk ? [`Versão ${v}.`] : doProjeto ? [`Este projeto usa a versão ${v}, que é antiga. Peça ao Claude: “atualize o SDK da ServiceNow deste projeto”.`] : v ? [`A versão ${v} é antiga.`, 'Atualizar'] : s.falta ? ['A ferramenta oficial que cria e publica os apps. Ocupa uns 340 MB.', 'Instalar'] : [NAO_SEI])),
    passo('plugin', 'Plugin do Claude', p === 'ligado', ...(p === 'ligado' ? ['Ligado nesta conta. Vale nas conversas novas.'] : p === 'desligado' ? ['Está nesta conta, mas desligado.', 'Ligar'] : p ? ['O oficial da ServiceNow: ensina o Claude a usar o SDK.', 'Instalar'] : [NAO_SEI])),
    passo('entrar', 'Entrar na instância', temSdk && entrou, ...(!temSdk ? ['Primeiro, o SDK.'] : entrou ? [`Há um login guardado pelo SDK neste computador.${process.platform === 'linux' ? ' Depois de reiniciar, pode ser preciso entrar de novo.' : ''}`, 'Entrar de novo'] : ['O navegador abre, você entra e cola no terminal o código que aparecer.', 'Entrar'])),
    { ...passo('mcp', 'Conexão direta com a instância', false, 'Opcional. Peça ao administrador da instância para ativar o “MCP Server Console” e criar um acesso OAuth para o Claude: ele passa o endereço, que você põe em Conectores.'), opcional: true },
  ]
}

const lista = async (cfg, cwd) => [{
  id: 'servicenow',
  nome: 'ServiceNow',
  diz: 'O Claude cria, muda e publica apps na sua instância.',
  aviso: 'O que o Claude lê na instância vai para a Anthropic. Na instância de uma empresa, só com o sim da empresa.',
  passos: await passos(cfg, cwd),
}]

function instancia(txt) {
  const t = txt.trim().toLowerCase()
  const m = /^(?:https:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/?#].*)?$/.exec(/^[a-z0-9-]+$/.test(t) ? t + '.service-now.com' : t)
  return m ? 'https://' + m[1] : ''
}

async function instala(comando, onde, frase) {
  const r = await roda(comando, { ...onde, prazo: PRAZOS.instala })
  if (r.cod === 0) return
  console.error('craude', 'kit', r.cod, (r.erro.match(/\bE[A-Z]{3,}\b/) || [''])[0])
  throw new Error(/EACCES|EPERM/.test(r.erro) ? 'O computador não deixou trocar a versão instalada. Peça a quem cuida dele: npm install -g @servicenow/sdk@latest' : frase)
}

const FAZ = {
  node: async () => void (await vscode.env.openExternal(vscode.Uri.parse('https://nodejs.org/pt/download'))),
  async sdk() {
    const velho = (await sdk()).v
    await instala(velho ? abre('npm', ['install', '-g', SDK + '@latest']) : abre('npx', ['--yes', SDK, '--version']), {}, 'O SDK não foi instalado. Veja se há internet e tente de novo.')
  },
  async plugin({ cfg, cwd }) {
    const liga = (await plugin(cfg, cwd)) === 'desligado'
    await instala(comoAbrir(['plugin', liga ? 'enable' : 'install', PLUGIN]), { cfg, cwd }, `O plugin não foi ${liga ? 'ligado' : 'instalado'}. Veja se há internet e tente de novo.`)
  },
  async entrar({ terminal }) {
    const txt = await vscode.window.showInputBox({ title: 'Entrar na instância', prompt: 'O endereço dela, como aparece no navegador. A senha você digita só no site da ServiceNow.', placeHolder: 'https://dev12345.service-now.com', ignoreFocusOut: true, validateInput: v => (v.trim() && !instancia(v) ? 'Copie o endereço do navegador, como https://dev12345.service-now.com.' : undefined) })
    const url = txt && instancia(txt)
    if (!url) return
    const args = ['--yes', SDK, 'auth', '--add', url, '--type', 'oauth', '--alias', url.slice(8).split('.')[0]]
    await terminal('Entrar: ServiceNow', ...(WIN ? abre('npx', [...args, '&', 'pause']) : abre('sh', ['-c', '"$0" "$@"; printf "\\nAperte Enter para fechar."; read x', 'npx', ...args])))
  },
}

const indo = new Map()
async function faz(id, passo, onde) {
  if (id !== 'servicenow' || !Object.hasOwn(FAZ, passo)) throw new Error('Passo desconhecido: ' + id + ' ' + passo)
  if (passo === 'node' || passo === 'entrar') return FAZ[passo](onde)
  const chave = passo === 'plugin' ? passo + onde.cfg : passo
  if (!indo.has(chave)) indo.set(chave, FAZ[passo](onde).finally(() => indo.delete(chave)))
  await indo.get(chave)
}

module.exports = { PRAZOS, faz, instancia, lista }
