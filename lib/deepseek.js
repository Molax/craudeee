const fs = require('fs')
const path = require('path')
const { CASA, json, login } = require('./contas')

const CASA_DELE = 'https://api.deepseek.com'
const SITE = 'https://platform.deepseek.com/api_keys'
const CREDITO = 'https://platform.deepseek.com/top_up'
const PASTA = () => path.join(CASA, '.claude-deepseek')
const ambiente = chave => ({
  ANTHROPIC_BASE_URL: CASA_DELE + '/anthropic', ANTHROPIC_AUTH_TOKEN: chave,
  ANTHROPIC_DEFAULT_OPUS_MODEL: 'deepseek-v4-pro[1m]', ANTHROPIC_DEFAULT_SONNET_MODEL: 'deepseek-flash[1m]', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'deepseek-flash', CLAUDE_CODE_SUBAGENT_MODEL: 'deepseek-flash',
})

async function confere(chave, busca = fetch) {
  try {
    const r = await busca(CASA_DELE + '/user/balance', { headers: { Authorization: 'Bearer ' + chave }, redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!r.ok) return { ok: false, nega: r.status === 401 }
    const j = await r.json(), l = j.balance_infos || [], b = l.find(x => x.total_balance > 0 && x.currency === 'USD') || l.find(x => x.total_balance > 0) || l.find(x => x.currency === 'USD') || l[0]
    return { ok: true, saldo: j.is_available !== false, ...(b ? { valor: Number(b.total_balance), moeda: b.currency } : {}) }
  } catch {
    return { ok: false, nega: false }
  }
}

function grava(cfg, chave) {
  fs.mkdirSync(path.join(cfg, 'projects'), { recursive: true, mode: 0o700 })
  const arq = path.join(cfg, 'settings.json'), novo = `${arq}.${process.pid}`, s = json(arq) || { model: 'sonnet' }
  fs.writeFileSync(novo, JSON.stringify({ ...s, env: { ...s.env, ...ambiente(chave) } }, null, 2), { mode: 0o600 })
  fs.renameSync(novo, arq)
  const dela = path.join(cfg, '.claude.json')
  if (!fs.existsSync(dela)) fs.writeFileSync(dela, JSON.stringify({ hasCompletedOnboarding: true }), { mode: 0o600 })
}

const RECUSOU = 'O DeepSeek não aceitou essa chave. Confira se ela foi copiada inteira.'

async function poe({ window, env, Uri }, { cfg = PASTA(), mostra, abre, busca, folga = 500 }) {
  const diz = (txt, detail, ...botoes) => window.showInformationMessage(txt, { modal: true, detail }, ...botoes)
  const deOutra = () => fs.existsSync(cfg) && !login(cfg).chave && (diz('O DeepSeek não foi adicionado', 'Já existe outra conta com o nome deepseek neste computador.'), true)
  if (deOutra()) return
  const tinha = fs.existsSync(cfg)
  if (!tinha) {
    const q = await diz('Usar o DeepSeek aqui', 'Você precisa de uma chave do site do DeepSeek. Ele cobra por uso, do crédito que você colocar lá.\n\nO que você escrever nessas conversas, e os arquivos que elas lerem, vão para o DeepSeek, e não para o Claude.', 'Já tenho a chave', 'Criar a chave')
    if (!q) return
    if (q === 'Criar a chave') env.openExternal(Uri.parse(SITE))
  }
  const vistas = new Map()
  const olha = k => vistas.get(k) || (vistas.set(k, confere(k, busca)), vistas.get(k))
  const validateInput = async v => {
    const k = v.trim()
    if (!k) return
    if (!/^[\x21-\x7e]+$/.test(k)) return 'A chave não tem espaço nem acento.'
    if ((await olha(k)).nega) return RECUSOU
  }
  const txt = await window.showInputBox({ title: tinha ? 'Trocar a chave do DeepSeek' : 'Adicionar DeepSeek', prompt: 'Cole a chave e aperte Enter. Ela fica guardada só neste computador.', placeHolder: 'sk-...', password: true, ignoreFocusOut: true, validateInput })
  const chave = (txt || '').trim()
  if (!chave) return
  let c = await olha(chave)
  const depois = async (...x) => (await new Promise(r => setTimeout(r, folga)), diz(...x))
  while (!c.ok) {
    if ((await depois(c.nega ? RECUSOU : 'O DeepSeek não respondeu', c.nega ? 'Nada mudou.' : 'Nada mudou. Pode ser a internet ou o site deles.', 'Tentar de novo')) !== 'Tentar de novo') return
    if (c.nega) return poe({ window, env, Uri }, { cfg, mostra, abre, busca, folga })
    c = await confere(chave, busca)
  }
  if (deOutra()) return
  grava(cfg, chave)
  mostra(cfg)
  const onde = tinha ? 'A chave foi trocada. Conversas já abertas continuam com a antiga.' : 'A conta deepseek entrou na lista do painel.'
  const [sim, faz] = c.saldo ? ['Começar uma conversa', () => abre(cfg)] : ['Abrir o site', () => env.openExternal(Uri.parse(CREDITO))]
  if ((await depois(c.saldo ? 'O DeepSeek está funcionando' : 'A chave está certa, mas falta crédito', c.saldo ? onde : `${onde} Para ele responder, coloque crédito no site do DeepSeek.`, sim)) === sim) return faz()
}

module.exports = { CREDITO, ambiente, confere, poe }
