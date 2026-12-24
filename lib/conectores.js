const cp = require('child_process')
const fs = require('fs')
const path = require('path')
const { arqLogin, raiz } = require('./confianca')
const { BASE, json, jsonFixo } = require('./contas')

const WIN = process.platform === 'win32'
const CURTO = { MCP_TIMEOUT: '1' }
const DIRETORIO = 'https://claude.ai/directory'
const ESTADO = [['bom', /^connected/i], ['entrar', /^needs authentication/i], ['aprovar', /^pending approval/i], ['desligado', /^disabled/i], ['empresa', /^blocked/i], ['conferir', /^not checked/i], ['falhou', /^failed/i]]
const ESCOPO = [['user', /^user/i], ['local', /^local/i], ['project', /^project/i], ['empresa', /^(enterprise|managed)/i], ['plugin', /^(plugin|dynamic)/i], ['claude.ai', /^claude\.?ai/i]]
const MEUS = ['user', 'local']

const semCor = s => String(s || '').replace(/\x1b\[[0-9;]*m/g, '')
const acha = (l, s) => (l.find(([, r]) => r.test(s)) || [])[0]
const como = s => acha(ESTADO, s.replace(/^[^\p{L}]+/u, '')) || 'novo'
const motivo = s => (s || '').replace(/\?\S+/g, '').replace(/\b(bearer|basic|token|api[-_ ]?key|key|secret|password|authorization)\b(["'\s:=]+)(?!(?:is|was|not|has|expired|invalid|required|missing)\b)\S+/gi, '$1$2…').replace(/[\w.+/=-]{20,}/g, p => (/\d/.test(p) && /[A-Za-z]/.test(p) && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(p) ? '…' : p)).slice(0, 160)
const casa = u => {
  try {
    return new URL(u).host
  } catch {
    return ''
  }
}
const deNome = n => (n.startsWith('claude.ai ') ? 'claude.ai' : n.startsWith('plugin:') ? 'plugin' : undefined)
const serve = n => typeof n === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ._:()/+-]*$/u.test(n)

function le(txt) {
  const lista = [], linhas = semCor(txt).split(/\r?\n/), topo = l => /^(Checking MCP|No MCP servers)/.test(l)
  let sobra = 0
  for (const l of linhas.slice(linhas.findIndex(topo) + 1)) {
    if (!l.trim() || topo(l)) continue
    const [, nome, alvo, s] = /^(\S.*?): (https?:\/\/\S+)(?: \([^)]*\))? - (.+)$/.exec(l) || /^(\S.*?): (.*?) - ([^\p{L}\p{N}\s] .+)$/u.exec(l) || []
    if (!nome) sobra++
    else lista.push({ nome, host: casa(alvo), de: deNome(nome), st: como(s), porque: motivo((/ — (.+)$/.exec(s) || [])[1]) })
  }
  return { lista, sobra, vazia: /^No MCP servers/m.test(txt) }
}

const trocas = p => (p.match(/\d(?=[A-Za-z])|[A-Za-z](?=\d)/g) || []).length
const mistura = (l, n) => l.some(p => p.length >= 20 && trocas(p) >= n)
const semChave = u => !u.username && !u.password && !u.search && !u.hash && !mistura(u.pathname.split(/[^A-Za-z0-9]+/), 1) && !mistura(u.pathname.split('/').map(p => p.replace(/[^A-Za-z0-9]/g, '')), 4)

function ficha(txt) {
  const r = {}
  for (const l of semCor(txt).split(/\r?\n/)) {
    const m = /^ {2}(\S[^:]*):(?: (.*))?$/.exec(l)
    if (m) r[m[1]] = m[2] || ''
  }
  const so = Object.keys(r).every(k => ['Scope', 'Status', 'Issue', 'Type', 'URL'].includes(k)) && /^(http|sse)$/.test(r.Type) && casa(r.URL) && semChave(new URL(r.URL))
  return { achou: 'Status' in r, de: acha(ESCOPO, r.Scope || ''), st: como(r.Status || ''), porque: motivo(r.Issue), host: r.Type && casa(r.URL), volta: so ? { tipo: r.Type, url: r.URL } : undefined }
}

function soEndereco({ cfg, cwd }, nome, de) {
  const j = json(arqLogin(cfg)) || {}
  const x = ((de === 'user' ? j : (j.projects || {})[raiz(fs.realpathSync(cwd)).dir.replace(/\\/g, '/')] || {}).mcpServers || {})[nome]
  return !!x && Object.keys(x).every(n => n === 'type' || n === 'url')
}

function endereco(txt) {
  const dito = String(txt || '').trim()
  let u
  try {
    u = new URL(/^[\w-]+(\.[\w-]+)+([/:]|$)/.test(dito) ? 'https://' + dito : dito)
  } catch {
    return { erro: 'Cole o endereço inteiro, começando com https://' }
  }
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) return { erro: 'O endereço precisa começar com https://, para ninguém ler o que passa no caminho.' }
  if (!semChave(u)) return { erro: 'Esse endereço parece levar uma chave dentro, e o CRAUDE não mexe com chaves. Adicione este em um terminal, com “claude mcp add”.' }
  if (!/^[\w.~:/@+[\]-]+$/.test(u.href)) return { erro: 'Esse endereço tem um sinal que não serve aqui. Copie de novo do site do conector.' }
  return { url: u.href }
}

function ruim({ url, nome, cliente, porta, segredo }, usados) {
  const e = endereco(url)
  if (e.erro) return { campo: 'url', txt: e.erro }
  if (!/^[A-Za-z0-9][\w-]{0,63}$/.test(nome || '')) return { campo: 'nome', txt: nome ? 'Use só letras sem acento, números, - e _.' : 'Dê um nome curto, sem espaços.' }
  if (usados.includes(nome)) return { campo: 'nome', txt: 'Já existe um conector com esse nome.' }
  if (cliente ? !/^\w[\w.@:~/-]*$/.test(cliente) : segredo) return { campo: 'cliente', txt: cliente ? 'Copie só o código, sem espaços.' : 'Escreva o código que o site deu junto com a senha.' }
  if (porta && !(/^\d{4,5}$/.test(porta) && porta >= 1024 && porta <= 65535)) return { campo: 'porta', txt: 'Use um número de 1024 a 65535.' }
}

const jeito = url => (/\/sse\/?$/.test(url) ? 'sse' : 'http')

function cria({ vscode, dir, como: abrir, ambiente, mostra, vale, kits }) {
  const { window } = vscode
  const sabe = new Map()
  const indo = new Map()
  const ditos = new Map()
  let onde
  let vez = 0, lendo = false, leitura, erro, sobra = 0
  let novo
  let erros = 0, dosKits, vezKits = 0
  const k = (nome = '', o = onde) => [o.cfg, o.cwd, nome].join('|')

  const roda = (args, o, mais, daLista) => new Promise(ok => {
    const env = { ...process.env, ...ambiente(), ...mais, CLAUDE_CONFIG_DIR: o.cfg }
    if (o.cfg === BASE) delete env.CLAUDE_CONFIG_DIR
    const p = cp.execFile(...abrir(args), { cwd: o.cwd, env, timeout: 90000, maxBuffer: 1 << 22, windowsHide: true }, (e, out, err) => ok({ rc: !e ? 0 : typeof e.code === 'number' ? e.code : -1, demorou: !!e && e.killed, out: String(out || ''), err: String(err || '') }))
    if (daLista) leitura = p
    p.stdin.end()
  })

  function terminal(q, titulo, args, o, cmd) {
    const [claude, a] = abrir(args), shellPath = cmd || claude
    const shellArgs = cmd ? args : args[0] === '/mcp' ? a : WIN ? [...a, '||', 'pause'] : a.map(s => s.replace('exec "$0" "$@"', '"$0" "$@" || { printf "\\nNão deu certo. Aperte Enter para fechar."; read x; }'))
    const e = indo.get(q) || {}
    return new Promise(ok => {
      e.t = window.createTerminal({ name: titulo, cwd: o.cwd, env: { ...ambiente(), CLAUDE_CONFIG_DIR: o.cfg === BASE ? null : o.cfg }, shellPath, shellArgs, isTransient: true })
      e.fio = window.onDidCloseTerminal(t => t === e.t && (e.fio.dispose(), (e.t = undefined), vale() && mostra(), ok()))
      e.t.show()
      mostra()
    })
  }

  function muda(o, nome, mais) {
    const l = sabe.get(k('', o)) || []
    sabe.set(k('', o), !mais ? l.filter(c => c.nome !== nome) : l.some(c => c.nome === nome) ? l.map(c => (c.nome === nome ? { ...c, ...mais } : c)) : [...l, { nome, host: '', ...mais }])
    mostra()
  }

  async function donos(o) {
    const fila = (sabe.get(k('', o)) || []).filter(c => !c.de && serve(c.nome))
    const um = async () => {
      for (let c; vale() && (c = fila.shift()); ) {
        const { de } = ficha((await roda(['mcp', 'get', c.nome], o, CURTO)).out)
        if (de && vale() && (sabe.get(k('', o)) || []).some(x => x.nome === c.nome)) muda(o, c.nome, { de })
      }
    }
    await Promise.all([um(), um(), um()])
  }

  async function lista() {
    const o = onde, q = k(), minha = ++vez
    const atual = () => minha === vez && vale()
    if (leitura) leitura.kill()
    lendo = true
    erro = undefined
    mostra()
    if (!sabe.has(q)) {
      const { lista: l } = le((await roda(['mcp', 'list'], o, CURTO, true)).out)
      if (!atual()) return
      if (l.length) {
        sabe.set(q, l.map(c => (['bom', 'entrar', 'falhou'].includes(c.st) ? { ...c, st: 'vendo', porque: '' } : c)))
        mostra()
        donos(o)
      }
    }
    const r = await roda(['mcp', 'list'], o, {}, true)
    if (!atual()) return
    lendo = false
    leitura = undefined
    const l = le(r.out), antes = sabe.get(q)
    if (r.rc || (!l.lista.length && !l.vazia)) {
      erro = r.rc === 127 ? 'falta' : r.demorou ? 'demorou' : r.rc ? 'falhou' : 'estranho'
      if (antes) sabe.set(q, antes.map(c => (c.st === 'vendo' ? { ...c, st: 'novo' } : c)))
    } else {
      sobra = l.sobra
      sabe.set(q, l.lista.map(c => ({ ...c, de: c.de || ((antes || []).find(a => a.nome === c.nome) || {}).de })))
      for (const c of l.lista) if (c.st === 'bom') ditos.delete(k(c.nome, o))
      donos(o)
    }
    mostra()
  }

  async function confere(o, nome) {
    const r = await roda(['mcp', 'get', nome], o)
    if (!vale()) return
    const f = ficha(r.out)
    if (/No MCP server named/.test(r.out + r.err)) muda(o, nome)
    else muda(o, nome, f.achou ? { st: f.st, porque: f.porque, ...(f.de ? { de: f.de } : {}), ...(f.host == null ? {} : { host: f.host }) } : { st: 'novo' })
    if (lendo && onde && k('', o) === k()) lista()
    return (sabe.get(k('', o)) || []).find(c => c.nome === nome)
  }

  const nota = () => path.join(dir(), 'conectores.json')
  const desligados = () => { const l = (jsonFixo(nota()) || {}).desligados; return Array.isArray(l) ? l.filter(d => d && serve(d.nome) && MEUS.includes(d.de) && casa(d.url)) : [] }
  const daqui = (d, o) => d.cfg === o.cfg && (d.de === 'user' || d.cwd === o.cwd)
  const este = (o, nome, de) => d => d.nome === nome && d.de === de && daqui(d, o)
  function anota(o, nome, de, volta) {
    const l = desligados().filter(d => !este(o, nome, de)(d))
    fs.mkdirSync(dir(), { recursive: true })
    fs.writeFileSync(nota() + '.tmp', JSON.stringify({ desligados: volta ? [...l, { cfg: o.cfg, cwd: o.cwd, nome, de, ...volta }] : l }), { mode: 0o600 })
    fs.renameSync(nota() + '.tmp', nota())
  }

  const chave = (nome, de) => (de ? `${nome}\n${de}` : nome)
  async function age(nome, faz, f, de) {
    const o = onde, q = k(nome), qd = k(chave(nome, de)), ja = indo.get(q)
    if (ja) return void (ja.t && ja.t.show())
    indo.set(q, { faz, de })
    ditos.delete(qd)
    mostra()
    let dito
    try {
      dito = await f(o, q)
    } catch (e) {
      console.error('craude', e.code || e.name)
      dito = 'Não deu certo. Tente de novo.'
    }
    indo.delete(q)
    if (!vale()) return
    if (dito) ditos.set(qd, dito)
    mostra()
  }

  const daPessoa = {
    tenta: async (o, q, nome) => (muda(o, nome, { st: 'vendo' }), void (await confere(o, nome))),
    async entra(o, q, nome) {
      await terminal(q, `Entrar: ${nome}`, ['mcp', 'login', nome], o)
      const c = vale() && (await confere(o, nome))
      if (c && c.st === 'entrar') return 'O login não terminou. Tente de novo quando quiser.'
    },
    async sai(o, q, nome) {
      if ((await roda(['mcp', 'logout', nome], o)).rc) return 'Não deu para sair. Tente pela tela do Claude.'
      const c = await confere(o, nome)
      if (c && c.st === 'bom') return 'Este conector funciona sem login.'
    },
    async desliga(o, q, nome) {
      const { de, volta: so } = ficha((await roda(['mcp', 'get', nome], o, CURTO)).out)
      if (!MEUS.includes(de)) return 'Este não é só seu. Desligue pela tela do Claude.'
      const volta = so && soEndereco(o, nome, de) ? so : undefined
      if (!volta && (await window.showWarningMessage(`Desligar ${nome}?`, { modal: true, detail: 'Ele tem ajustes próprios, como uma chave ou um programa, que o CRAUDE não guarda. Para usar de novo, será preciso configurar outra vez.' }, 'Desligar')) !== 'Desligar') return
      if (!vale()) return
      if (volta) anota(o, nome, de, volta)
      if ((await roda(['mcp', 'remove', nome, '--scope', de], o)).rc) {
        if (volta) anota(o, nome, de)
        return 'Não deu para desligar. Tente pela tela do Claude.'
      }
      await confere(o, nome)
    },
    async liga(o, q, nome, de) {
      const d = desligados().find(este(o, nome, de)), e = d && endereco(d.url)
      if (!d || e.erro || (await roda(['mcp', 'add', '--transport', d.tipo === 'sse' ? 'sse' : 'http', '--scope', d.de, nome, e.url], o)).rc) return 'Não deu para ligar. Adicione de novo pelo endereço.'
      muda(o, nome, { host: casa(e.url), de: d.de, st: 'vendo' })
      anota(o, nome, de)
      await confere(o, nome)
    },
    esquece: async (o, q, nome, de) => anota(o, nome, de),
  }

  async function poe(m) {
    if (!novo || novo.indo) return
    const o = onde, l = sabe.get(k()) || []
    const naoDeu = (campo, txt) => ((novo = { erro: { campo, txt, n: ++erros } }), mostra())
    const { nome, so, cliente, porta, segredo } = m
    const errado = ruim(m, l.map(c => c.nome))
    if (errado) return naoDeu(errado.campo, errado.txt)
    const { url } = endereco(m.url), de = so ? 'local' : 'user'
    const args = ['mcp', 'add', '--transport', jeito(url), '--scope', de, ...(cliente ? ['--client-id', cliente] : []), ...(porta ? ['--callback-port', String(porta)] : []), ...(segredo ? ['--client-secret'] : []), nome, url]
    const meu = (novo = { indo: true })
    mostra()
    const q = k('\nnovo')
    let r = { rc: 0, out: '', err: '' }
    if (segredo) {
      indo.set(q, { faz: 'poe' })
      await terminal(q, `Adicionar: ${nome}`, args, o)
      indo.delete(q)
    } else r = await roda(args, o)
    const f = !r.rc && vale() && ficha((await roda(['mcp', 'get', nome], o, CURTO)).out)
    if (!vale()) return
    const aqui = novo === meu
    if (!f || !f.achou) return aqui && (/already exists/.test(r.out + r.err) ? naoDeu('nome', 'Já existe um conector com esse nome.') : naoDeu('', segredo ? 'O conector não foi adicionado. Tente de novo quando quiser.' : 'O Claude não aceitou este conector. Confira o endereço e o nome.'))
    if (aqui) novo = undefined
    muda(o, nome, { host: casa(url), de: f.de || de, st: 'vendo' })
    await confere(o, nome)
  }

  async function leKits(o) {
    if (!kits) return
    const minha = ++vezKits
    const l = await Promise.resolve().then(() => kits.lista(o.cfg, o.cwd)).catch(() => undefined)
    if (minha !== vezKits || !vale()) return
    dosKits = Array.isArray(l) ? { lista: l } : { lista: (dosKits || {}).lista || [], erro: true }
    mostra()
  }
  const kit = ({ id, passo }) => age('\n' + id, 'kit', async (o, q) => {
    const deu = await Promise.resolve().then(() => kits.faz(id, passo, { cfg: o.cfg, cwd: o.cwd, terminal: (titulo, cmd, args) => terminal(q, titulo, args, o, cmd) })).then(() => '', e => (e && e.message) || 'Este passo não terminou. Tente de novo quando quiser.')
    if (!vale()) return
    const aqui = () => onde && k('', o) === k()
    if (aqui()) await leKits(o)
    if (aqui()) lista()
    if (deu) return deu
  })

  const para = ({ nome }) => { const e = indo.get(k(nome)); if (e && e.t) e.t.dispose() }
  function fecha() {
    const e = onde && indo.get(k())
    if (e && e.t && e.t.aVista && !e.t.aVista()) e.t.dispose()
    vez++
    vezKits++
    if (leitura) leitura.kill()
    leitura = onde = novo = dosKits = undefined
    lendo = false
    if (vale()) mostra()
  }
  function abre(cfg, cwd) {
    onde = { cfg, cwd }
    novo = dosKits = undefined
    sobra = 0
    lista()
    leKits(onde)
  }
  const FAZ = {
    fecha, lista, poe,
    novo: () => ((novo = {}), mostra()),
    desiste: () => ((novo = undefined), para({ nome: '\nnovo' }), mostra()),
    para,
    claude: () => age('', 'claude', async (o, q) => { await terminal(q, 'Conectores do Claude', ['/mcp'], o); if (vale() && onde && k('', o) === k()) lista() }),
    diretorio: () => vscode.env.openExternal(vscode.Uri.parse(DIRETORIO)),
    kits: () => leKits(onde),
    kit: m => kits && kit(m),
    mostraNovo: () => { const e = indo.get(k('\nnovo')); if (e && e.t) e.t.show() },
  }
  function faz(m) {
    if (!onde) return
    if (Object.hasOwn(FAZ, m.faz)) return void FAZ[m.faz](m)
    const [nome, de] = String(m.nome || '').split('\n')
    if (Object.hasOwn(daPessoa, m.faz) && serve(nome)) age(nome, m.faz, (o, q) => daPessoa[m.faz](o, q, nome, de), de)
  }

  function estado() {
    if (!onde) return undefined
    const l = sabe.get(k()), { cfg, cwd } = onde
    const com = (c, nome = c.nome, fora) => {
      let i = indo.get(k(nome)) || {}
      if (i.de !== c.de && (fora || i.de)) i = {}
      return { ...c, indo: i.faz, terminal: !!i.t, dito: ditos.get(k(chave(nome, fora && c.de))) }
    }
    return {
      cfg, pasta: path.basename(cwd), lendo, erro, sobra, novo: novo && { ...novo, terminal: !!(indo.get(k('\nnovo')) || {}).t },
      lista: l && l.map(c => ({ ...com(c), mexe: serve(c.nome), meu: MEUS.includes(c.de) })),
      desligados: desligados().filter(d => daqui(d, onde) && !(l || []).some(c => c.nome === d.nome && (!c.de || c.de === d.de))).map(d => com({ nome: d.nome, host: casa(d.url), de: d.de }, d.nome, true)),
      kits: dosKits && { ...dosKits, lista: dosKits.lista.map(x => com(x, '\n' + x.id)) },
    }
  }

  function solta() {
    for (const { fio } of indo.values()) if (fio) fio.dispose()
    indo.clear()
    fecha()
  }

  return { abre, estado, faz, solta }
}

module.exports = { cria, endereco, ficha, le }
