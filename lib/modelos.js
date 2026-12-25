const path = require('path')
const { jsonFixo, login } = require('./contas')

const FAMILIAS = [
  ['opus', 'Opus', 'Forte no dia a dia e no difícil'],
  ['sonnet', 'Sonnet', 'Bom para tarefas simples'],
  ['haiku', 'Haiku', 'O mais rápido, respostas curtas'],
  ['fable', 'Fable', 'O mais capaz, para o mais difícil'],
]
const ALTERNATIVO = { best: 'fable', default: 'opus', opusplan: 'opus' }

function parte(id) {
  const m = String(id || '').match(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{6,})?(\[1m\])?$/)
  if (!m) return undefined
  const f = FAMILIAS.find(x => x[0] === m[1])
  return { familia: m[1], versao: [Number(m[2]), Number(m[3] || 0)], nome: `${f ? f[1] : m[1]} ${m[2]}${m[3] ? '.' + m[3] : ''}${m[4] ? ' (memória grande)' : ''}` }
}

const DELE = [{ id: 'sonnet', nome: 'DeepSeek Flash', sobre: 'Rápido e barato, vê imagens' }, { id: 'opus', nome: 'DeepSeek Pro', sobre: 'Mais forte e mais caro, não vê imagens' }]
const nomeDele = id => (/^deepseek-.*flash/.test(id) ? DELE[0].nome : /^deepseek-.*pro/.test(id) ? DELE[1].nome : '')

function modelos(cfg, fora = []) {
  const { custos: precos, chave } = login(cfg)
  if (chave) return { atuais: DELE.map(m => ({ ...m })), outros: [] }
  const todos = Object.keys(precos).map(id => ({ id, custo: precos[id].inputTokens, ...parte(id) })).filter(m => m.nome)
  todos.sort((a, b) => b.versao[0] - a.versao[0] || b.versao[1] - a.versao[1])
  const atuais = FAMILIAS.map(([familia, nome, sobre]) => ({ familia, id: familia, nome, ...todos.find(m => m.familia === familia), sobre }))
  const base = atuais[0].custo
  for (const m of atuais) m.vezes = base && m.custo ? m.custo / base : undefined
  const usados = new Set(atuais.map(m => m.id))
  const limpo = ({ id, nome, sobre, vezes }) => ({ id, nome, sobre, vezes })
  const fica = m => !fora.some(f => m.familia === f || m.id === f)
  return { atuais: atuais.filter(fica).map(limpo), outros: todos.filter(m => !usados.has(m.id) && fica(m)).map(limpo) }
}

function padrao(cfg) {
  const s = jsonFixo(path.join(cfg, 'settings.json')) || {}
  const nome = String(s.model || 'default').toLowerCase()
  const familia = ALTERNATIVO[nome] || nome
  const m = modelos(cfg).atuais.find(x => x.id === nome || x.id.split('-')[1] === familia || x.id === familia)
  const id = m ? m.id : s.model || ''
  const por = (s.modelSettings || {})[id] || {}
  const teto = m => ((s.modelSettings || {})[m] || {}).maxEffortLevel || s.maxEffortLevel || ''
  return { modelo: id, teto, esforco: por.effortLevel || s.effortLevel || '', modo: (s.permissions || {}).defaultMode || 'default', segue: s.autoContinueAtUsageLimit !== false, semAgentes: ((s.permissions || {}).deny || []).includes('Workflow'), agentesFora: !!s.disableWorkflows }
}

module.exports = { modelos, padrao, nomeDe: (id, cfg) => (cfg && login(cfg).chave && (DELE.find(m => m.id === id) || {}).nome)   || (parte(id) || {}).nome || nomeDele(id) || (FAMILIAS.find(f => f[0] === id) || [])[1] || id || '' }
