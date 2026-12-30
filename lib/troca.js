const Module = require('module')
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const { json } = require('./contas')

const PASSA = 1
const FAZ = ['junta', 'solta', 'comeca', 'painel', 'ocupada', 'para']
const TELAS = ['painel.js', 'painel.css', 'desenhos.js', 'conectores.js', 'conectores.css', 'conversa.html', 'conversa.css']
const ESPERA_MS = 60000
const pesoDe = v => v.split('.').reduce((t, n) => t * 1000 + Number(n), 0)

const inteira = p => {
  const m = path.join(p, 'media')
  return ['extension.js', 'lib/app.js'].every(n => fs.existsSync(path.join(p, n))) && [...TELAS, ...(json(path.join(m, 'conversa.json')) || ['?'])].every(n => fs.existsSync(path.join(m, n)))
}

function acha(casa) {
  const [, id, minha] = path.basename(casa).match(/^(.+)-(\d+\.\d+\.\d+)$/) || []
  if (!id) return undefined
  const raiz = path.dirname(casa)
  const fora = apaga(casa)
  return fs.readdirSync(raiz)
    .filter(n => n.startsWith(id + '-') && /^\d+\.\d+\.\d+$/.test(n.slice(id.length + 1)) && !fora[n])
    .map(n => ({ v: n.slice(id.length + 1), pasta: path.join(raiz, n) }))
    .filter(x => pesoDe(x.v) > pesoDe(minha))
    .sort((a, b) => pesoDe(b.v) - pesoDe(a.v))
    .find(x => { const p = json(path.join(x.pasta, 'package.json')); return p && p.version === x.v && `${p.publisher}.${p.name}`.toLowerCase() === id.toLowerCase() })
}

const apaga = casa => json(path.join(path.dirname(casa), '.obsolete')) || {}
function outras(casa) {
  const eu = path.basename(casa), [, id] = eu.match(/^(.+)-\d+\.\d+\.\d+$/) || [], fora = apaga(casa)
  return id ? fs.readdirSync(path.dirname(casa)).filter(n => n !== eu && n.startsWith(id + '-') && !fora[n]) : []
}
const saiu = casa => !!apaga(casa)[path.basename(casa)] && !outras(casa).length

function empresta(pasta, vscode) {
  if (!Module._load.nossas) {
    const antes = Module._load, nossas = new Set()
    Module._load = Object.assign(function (nome, pai, ...r) {
      return nome === 'vscode' && pai && [...nossas].some(p => String(pai.filename).startsWith(p + path.sep)) ? vscode : antes.call(this, nome, pai, ...r)
    }, { nossas })
  }
  Module._load.nossas.add(pasta)
}

function esquece(pasta) {
  for (const k of Object.keys(require.cache)) if (k.startsWith(pasta + path.sep)) delete require.cache[k]
}

function esqueceVelhas(casa, primeira) {
  const real = p => { try { return fs.realpathSync(p) } catch { return p } }
  const igual = p => (process.platform === 'win32' ? p.toLowerCase() : p)
  const eu = real(casa), [, id, minha] = path.basename(eu).match(/^(.+)-(\d+\.\d+\.\d+)$/) || []
  if (!id) return
  const nossa = igual(path.join(path.dirname(eu), id + '-')), ficam = [primeira, real(primeira)].map(p => igual(p + path.sep))
  const velha = m => {
    const k = igual(String((m || {}).filename)), v = k.startsWith(nossa) && k.slice(nossa.length).split(path.sep)[0]
    return !!v && /^\d+\.\d+\.\d+$/.test(v) && pesoDe(v) < pesoDe(minha) && !ficam.some(p => k.startsWith(p))
  }
  for (const [k, m] of Object.entries(require.cache)) {
    if (!igual(k).startsWith(nossa)) continue
    if (velha(m)) delete require.cache[k]
    m.children = m.children.filter(c => !velha(c))
  }
}

function carrega(casa, vscode) {
  const pasta = fs.realpathSync(casa)
  if (!inteira(pasta)) throw Object.assign(new Error('files missing in ' + pasta), { recarrega: true })
  empresta(pasta, vscode)
  esquece(pasta)
  const dela = Object.assign(new Module(path.join(pasta, 'extension.js')), { filename: path.join(pasta, 'extension.js'), paths: [] })
  for (const n of fs.readdirSync(path.join(pasta, 'lib'))) if (n.endsWith('.js')) dela.require(path.join(pasta, 'lib', n))
  for (const n of fs.readdirSync(path.join(pasta, 'media'))) if (n.endsWith('.js')) new vm.Script(fs.readFileSync(path.join(pasta, 'media', n), 'utf8'), { filename: n })
  const novo = dela.require(path.join(pasta, 'lib', 'app.js'))
  if (novo.passa !== PASSA || novo.vscode !== vscode || !FAZ.every(f => typeof novo[f] === 'function')) throw Object.assign(new Error('another protocol: ' + novo.passa), { recarrega: true })
  return novo
}

async function quieta(app) {
  for (const fim = Date.now() + ESPERA_MS; app.ocupada(); await new Promise(r => setTimeout(r, 200))) if (Date.now() > fim) throw Object.assign(new Error('busy'), { ocupada: true })
}

async function troca(janela, { pasta }) {
  const velho = janela.app
  const antes = janela.pasta
  let novo
  try {
    novo = carrega(pasta, janela.vscode)
    await quieta(velho)
    const tudo = velho.junta()
    try {
      velho.solta()
      Object.assign(janela, { app: novo, pasta })
      novo.comeca(janela, tudo)
    } catch (e) {
      try { novo.solta() } catch (x) { console.error('craude', x) }
      Object.assign(janela, { app: velho, pasta: antes })
      velho.comeca(janela, tudo)
      throw e
    }
  } catch (e) {
    try { esquece(fs.realpathSync(pasta)) } catch {}
    throw e
  }
}

const menusNovos = (inicial, pasta) => {
  const [a, b] = [inicial, pasta].map(p => JSON.stringify((json(path.join(p, 'package.json')) || {}).contributes))
  return !!a && a !== b
}

module.exports = { PASSA, acha, esqueceVelhas, menusNovos, outras, quieta, saiu, troca }
