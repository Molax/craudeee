const fs = require('fs')
const path = require('path')
const antigravity = require('./antigravity')
const codex = require('./codex')

const OUTRAS = {
  codex: { nome: 'Codex', linha: 'Codex', de: 'assinatura do ChatGPT', dela: 'da OpenAI', conta: 'do ChatGPT', le: codex, dito: 'codex-busca.dito', instala: 'https://chatgpt.com/codex/install', com: 'sh', env: { CODEX_NON_INTERACTIVE: '1' }, site: 'https://developers.openai.com/codex/cli' },
  gemini: { nome: 'Antigravity', linha: 'Gemini', de: 'conta do Google, com o Gemini', dela: 'do Google', conta: 'do Google', le: antigravity, dito: 'antigravity.dito', instala: 'https://antigravity.google/cli/install', com: 'bash', site: 'https://antigravity.google/docs/cli/install' },
}
const indo = new Map()

async function escolhe({ window }, dir, fora) {
  const onde = id => (fora(id) ? ', fora do painel' : (OUTRAS[id].le.olha(dir) || {}).pct >= 0 ? ', já no painel' : '')
  const itens = [{ id: 'claude', label: 'Claude', description: 'mais uma conta, com limite próprio' }, ...Object.entries(OUTRAS).map(([id, o]) => ({ id, label: o.nome, description: o.de + onde(id) })), { id: 'deepseek', label: 'DeepSeek', description: 'pago por uso, com uma chave' }]
  const q = await window.showQuickPick(itens, { title: 'Adicionar assinatura', placeHolder: 'Qual assinatura você quer usar aqui?' })
  return q && q.id
}

function instalador({ instala, com, env }, plat = process.platform) {
  const diz = 'Não deu certo. Aperte Enter para fechar.'
  if (plat === 'win32') return { env, shellPath: 'powershell.exe', shellArgs: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `try { irm ${instala}.ps1 -ErrorAction Stop | iex } catch { Write-Host $_; Read-Host '${diz}'; exit 1 }`] }
  return { env, shellPath: '/bin/sh', shellArgs: ['-c', `f=$(mktemp) && curl -fsSL ${instala}.sh -o "$f" && ${com} "$f"; c=$?; rm -f "$f"; [ $c = 0 ] || { printf '\\n${diz}'; read x; }; exit $c`] }
}
const entrada = exe => (/\.cmd$/i.test(exe) ? { shellPath: process.env.ComSpec || 'cmd.exe', shellArgs: `/d /s /c ""${exe}" login"` } : { shellPath: exe, shellArgs: ['login'] })

const noTerminal = (id, { window }, o) => new Promise(ok => {
  const t = window.createTerminal({ ...o, isTransient: true })
  const fio = window.onDidCloseTerminal(x => x === t && (fio.dispose(), indo.delete(id), ok()))
  indo.set(id, { t, fio })
  t.show()
})

async function agora({ le }, dir) {
  await le.acabou(dir)
  le.esquece(dir)
  le.olha(dir)
  await le.acabou(dir)
  return le.olha(dir) || { sem: !!le.cru(dir).sem }
}

async function poe(id, v, { dir, volta, mostra, vale }) {
  const o = OUTRAS[id], { window } = v
  if (indo.has(id)) return void indo.get(id).t.show()
  const noSite = q => q === 'Ver o site' && v.env.openExternal(v.Uri.parse(o.site))
  volta(id)
  const falta = !(await o.le.acha(true)).length
  let d = falta ? {} : await agora(o, dir)
  if (!vale()) return
  if (falta || (d.velha && d.porque !== 'fora')) {
    const [frase, faz] = falta ? [`O ${o.nome} ainda não está neste computador.`, 'Instalar'] : d.porque ? [`O ${o.nome} está instalado, mas não abre.`, 'Instalar de novo'] : [`O ${o.nome} deste computador é antigo.`, 'Atualizar']
    const q = await window.showInformationMessage(frase, { modal: true, detail: `O CRAUDE roda o instalador oficial ${o.dela}, em um terminal à sua vista.${falta ? ` Depois o navegador abre para você entrar com sua conta ${o.conta}.` : ''}` }, faz, 'Ver o site')
    if (noSite(q) || q !== faz || !vale()) return
    await noTerminal(id, v, { name: `Instalar: ${o.nome}`, ...instalador(o) })
    if (!vale()) return
    if (!(await o.le.acha(true)).length) return void window.showWarningMessage(`O ${o.nome} não foi instalado.`, 'Ver o site').then(noSite)
    d = await agora(o, dir)
    if (!vale()) return
  }
  if (d.porque === 'fora') {
    await noTerminal(id, v, { name: `Entrar: ${o.nome}`, ...entrada(o.le.cru(dir).exe) })
    if (!vale()) return
    d = await agora(o, dir)
  }
  const jaDito = fs.existsSync(path.join(dir, o.dito))
  mostra()
  if (d.pct >= 0) return void (jaDito && window.showInformationMessage(`Pronto, o ${o.linha} está no painel.`))
  window.showWarningMessage(d.porque === 'fora' ? `O login do ${o.nome} não terminou. Tente de novo quando quiser.` : d.sem ? `Essa conta do ${o.nome} não tem assinatura, então não há limite para mostrar.` : `O ${o.nome} não respondeu agora. O painel tenta de novo sozinho.`)
}

const pronta = (id, dir) => { const d = OUTRAS[id].le.olha(dir); return !!d && !d.velha && d.pct >= 0 }
function conversa(id, { window }, { dir, cwd, coluna }) {
  const o = OUTRAS[id], exe = o.le.cru(dir).exe
  if (!exe) return void window.showWarningMessage(`O ${o.nome} não foi achado neste computador.`)
  const cmd = /\.cmd$/i.test(exe)
  window.createTerminal({ name: o.linha, cwd, location: { viewColumn: coluna || -1 }, shellPath: cmd ? process.env.ComSpec || 'cmd.exe' : exe, shellArgs: cmd ? `/d /s /c ""${exe}""` : [] }).show()
}

function solta() {
  for (const { fio } of indo.values()) fio.dispose()
  indo.clear()
}

module.exports = { OUTRAS, conversa, entrada, escolhe, instalador, poe, pronta, solta }
