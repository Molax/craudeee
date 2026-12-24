const cp = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const CANCELA = require('./cancela')
const { raiz: doGit } = require('./confianca')
const { chave, nome } = require('./pastas')

const WIN = process.platform === 'win32'
const PRAZO = { busca: 20000, le: 20000, vale: 120000, some: 10000 }
const PEDIDO = 'Deixe esta pasta em dia com a versão principal que está no servidor, sem perder nada do que está aqui: nem os arquivos mudados, nem as atualizações que ainda não foram enviadas. Antes de mexer, veja o que há de diferente. Se algo bater de frente, pare e me explique em palavras simples. No fim, me diga como ficou.'
const MOTIVO = {
  tempo: 'o servidor demorou demais para responder.',
  rede: 'parece que este computador está sem internet.',
  preso: 'outro programa está mexendo nela agora.',
  acesso: 'o servidor não deixou entrar, ou o endereço dela mudou.',
}
const REASON = { tempo: 'timeout', rede: 'network', preso: 'locked by another git', acesso: 'access' }
const MEIO = { 'rebase-merge': 'rebase', 'rebase-apply': 'rebase', MERGE_HEAD: 'merge', CHERRY_PICK_HEAD: 'cherry-pick', REVERT_HEAD: 'revert', BISECT_LOG: 'bisect' }
const FORA = ['core.hooksPath=/dev/null', 'core.fsmonitor=false', 'gc.auto=0', 'maintenance.auto=false', 'merge.autoStash=false'].flatMap(x => ['-c', x])

const andando = new Set()
const feitas = new Map()
const relendo = new WeakSet()

function mata(p) {
  if (WIN) return void cp.execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {})
  try {
    process.kill(-p.pid, 'SIGTERM')
  } catch {
  }
}

function git(v, args, { ms = PRAZO.le, ...mais } = {}) {
  return new Promise(ok => {
    if (v.parou) return ok({ cod: -1, out: '', err: '' })
    const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, ...env } = process.env
    let out = '', err = '', relogio
    const acaba = cod => (clearTimeout(relogio), (v.para = undefined), ok({ cod, out, err }))
    const p = cp.spawn('git', [...FORA, '-C', v.cwd, ...args], {
      cwd: os.homedir(), windowsHide: true, detached: !WIN, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...env, LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS: '', SSH_ASKPASS_REQUIRE: 'never', ...mais },
    })
    p.on('error', () => acaba(-1)).on('close', acaba)
    p.stdout.setEncoding('utf8').on('data', d => (out += d))
    p.stderr.setEncoding('utf8').on('data', d => (err += d))
    if (!ms) return
    v.para = cod => (mata(p), acaba(cod || -1))
    relogio = setTimeout(() => v.para('tempo'), ms)
  })
}

async function ssh(v) {
  const seu = process.env.GIT_SSH_COMMAND || (await git(v, ['config', '--get', 'core.sshCommand'])).out.trim() || (process.env.GIT_SSH ? '' : 'ssh')
  return seu && !/plink/i.test(seu) ? { GIT_SSH_COMMAND: seu + ' -o BatchMode=yes' } : {}
}

const porque = ({ cod, err }) => cod === 'tempo' ? 'tempo'
  : /resolve host|unreachable|No route to host|Connection (refused|timed out|reset)|Failed to connect|timed out/i.test(err) ? 'rede'
    : /\.lock|cannot lock/.test(err) ? 'preso' : 'acesso'

const marca = ({ dir, comum, base }) => [...['index', 'HEAD', 'logs/HEAD'].map(f => path.join(dir, f)), path.join(comum, 'packed-refs'), path.join(comum, 'refs/remotes', base || '')].map(f => {
  try {
    return fs.statSync(f).mtimeMs
  } catch {
    return 0
  }
}).join()

async function le(v, r) {
  const sinal = marca(r)
  const { cod, out } = await git(v, ['status', '--porcelain=v2', '--branch', '--untracked-files=no'])
  if (cod) return cod === 'tempo' ? { ...r, falhou: cod } : undefined
  const l = out.split('\n'), diz = k => (l.find(x => x.startsWith(`# branch.${k} `)) || '').slice(k.length + 10)
  const [, frente, atras] = diz('ab').match(/\+(\d+) -(\d+)/) || []
  const e = {
    ...r, sinal, ramo: diz('head').replace('(detached)', ''), base: diz('upstream'), frente: Number(frente || 0), atras: Number(atras || 0), principal: '', longe: 0,
    mudados: l.filter(x => /^[12] /.test(x)).length, conflitos: l.filter(x => x.startsWith('u ')).length, meio: MEIO[Object.keys(MEIO).find(f => fs.existsSync(path.join(r.dir, f)))] || '',
  }
  if (!r.remoto) return e
  const refs = ['HEAD', 'main', 'master'].map(n => `refs/remotes/${r.remoto}/${n}`)
  const tem = new Map((await git(v, ['for-each-ref', '--format=%(refname) %(symref)', ...refs])).out.split('\n').map(x => x.split(' ')))
  const alvo = tem.get(refs[0]) || refs.slice(1).find(x => tem.has(x))
  if (!alvo || alvo === 'refs/remotes/' + e.base) return e
  return { ...e, principal: alvo.slice(13), longe: Number((await git(v, ['rev-list', '--count', 'HEAD..' + alvo])).out) || 0 }
}

const real = p => {
  try {
    return fs.realpathSync.native(p)
  } catch {
    return path.resolve(p)
  }
}
const algum = (raiz, trabalham) => trabalham().some(p => {
  const r = p ? path.relative(real(raiz), real(p)) : '..'
  return !/^\.\.([\\/]|$)/.test(r) && !path.isAbsolute(r)
})

const soPorta = () => process.platform === 'darwin' && (process.env.PATH || '').split(':').find(d => fs.existsSync(path.join(d, 'git'))) === '/usr/bin' && new Promise(ok => cp.execFile('xcode-select', ['-p'], e => ok(!!e)))

async function olha(v, trabalham) {
  if (!doGit(real(v.cwd)).repo || (await soPorta())) return undefined
  const { cod, out } = await git(v, ['rev-parse', '--show-toplevel', '--absolute-git-dir', '--git-common-dir', '--show-superproject-working-tree'])
  const [raiz, dir, comum, acima] = out.split('\n')
  if (cod || acima) return undefined
  const r = { raiz, dir, comum: path.resolve(v.cwd, comum), nome: nome(v.cwd) }
  const x = await le(v, r)
  if (!x || x.falhou) return x
  const remotos = (await git(v, x.ramo ? ['config', '--get', `branch.${x.ramo}.remote`] : ['remote'])).out.split('\n').filter(Boolean)
  Object.assign(r, { base: x.base, remoto: remotos.includes('origin') ? 'origin' : remotos[0] })
  if (!r.remoto || r.remoto === '.' || (x.ramo && !x.base)) return undefined
  const busca = await git(v, ['fetch', '--quiet', '--no-recurse-submodules', '--', r.remoto], { ms: PRAZO.busca, ...(await ssh(v)) })
  if (busca.cod) r.falhou = porque(busca)
  const e = await le(v, r)
  if (!e || e.falhou || !e.atras) return e
  if (algum(raiz, trabalham)) return { ...e, ocupada: true }
  if (v.parou || !e.ramo || e.frente || e.mudados || e.conflitos || e.meio) return e
  await git(v, ['merge', '--ff-only', '--quiet', '@{upstream}'], { ms: 0 })
  const z = await le(v, r)
  return z && { ...z, trouxe: Math.max(0, e.atras - z.atras) }
}

const torto = e => !!(e.falhou || e.meio || e.conflitos || e.atras || e.longe || !e.ramo)
const soFalhou = e => !!e.falhou && !e.meio && !e.conflitos
const conta = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
const atras = n => conta(n, 'atualização atrás', 'atualizações atrás')

function sobra(e, curto) {
  const l = [
    e.conflitos && conta(e.conflitos, 'arquivo em conflito', 'arquivos em conflito'),
    e.atras && (e.meio || e.longe) && `${e.atras.toLocaleString('pt-BR')} por receber`,
    e.frente && (curto ? conta(e.frente, 'sua por enviar', 'suas por enviar') : conta(e.frente, 'atualização sua por enviar', 'atualizações suas por enviar')),
    e.mudados && conta(e.mudados, 'arquivo mudado', 'arquivos mudados'),
  ].filter(Boolean)
  return l.length ? ', com ' + [l.slice(0, -1).join(', '), l.at(-1)].filter(Boolean).join(' e ') : ''
}

function frase(e) {
  const diz = e.meio ? 'parou no meio de uma atualização'
    : !e.ramo ? e.longe ? `está numa versão antiga, ${atras(e.longe)} da principal` : 'está fora da versão principal'
      : e.longe ? `está na versão “${e.ramo}”, ${atras(e.longe)} da principal`
        : e.atras ? `está ${atras(e.atras)}` : ''
  return `${e.nome} ${diz ? diz + sobra(e, true) : 'está' + sobra(e).slice(1)}.${e.ocupada ? ' Há uma conversa trabalhando nela.' : ''}`
}

function opcoes(e) {
  if (e.vai || !torto(e)) return []
  return [e.ocupada ? { nome: 'Conferir de novo', confere: true } : soFalhou(e) ? { nome: 'Tentar de novo', confere: true } : { nome: 'Pedir para acertar', txt: PEDIDO }, { nome: 'Deixar assim' }]
}

function mostra(c) {
  const e = c.repo
  if (!e) return undefined
  const fica = !e.viu && !e.fechou && c.vazia()
  if (e.vai) return { txt: fica && e.forca ? `Conferindo ${nome(c.cwd)} de novo…` : undefined, dica: 'Conferindo se está em dia…', alerta: false, ops: [] }
  const so = soFalhou(e), mal = torto(e)
  const txt = so ? `Não deu para conferir se ${e.nome} está em dia.` : mal ? frase(e) : e.trouxe && !(e.ate < Date.now()) ? `${e.nome} atualizada: ${conta(e.trouxe, 'novidade', 'novidades')}.` : undefined
  const dica = so ? `Não deu para conferir se está em dia: ${MOTIVO[e.falhou]}` : mal ? frase(e) + (e.falhou ? ` Não deu para buscar as novidades: ${MOTIVO[e.falhou]}` : '') : 'Em dia' + sobra(e)
  return { txt: fica ? txt : undefined, dica, alerta: mal && !so, ops: opcoes(e).map(o => o.nome), t: e.t }
}

const varios = (n, x) => `${n} ${x}${n === 1 ? '' : 's'}`
const ingles = e => `CRAUDE checked the folder of this conversation: ${[
  e.ramo ? `branch ${e.ramo}` : 'detached HEAD',
  e.base && `${e.frente} ahead and ${e.atras} behind ${e.base}`,
  e.longe && `${e.longe} behind ${e.principal}`,
  e.mudados && varios(e.mudados, 'tracked file') + ' changed',
  e.meio && `a ${e.meio} left half done`,
  e.conflitos && varios(e.conflitos, 'file') + ' in conflict',
  e.ocupada && 'a conversation was at work in it, so nothing was brought in',
  e.falhou && `origin could not be fetched (${REASON[e.falhou]}), so it may be further behind`,
].filter(Boolean).join(', ')}. Say so before working on old code.`

function confere(c, trabalham, forca) {
  solta(c)
  const vez = (c.repo = { vai: true, forca: !!forca }), k = chave(c.cwd)
  let v = feitas.get(k)
  if (!v || v.parou || (v.fim && (forca || Date.now() - v.fim > PRAZO.vale))) {
    v = { cwd: c.cwd, quem: new Set() }
    feitas.set(k, v)
    andando.add(v)
    v.p = olha(v, trabalham).catch(e => console.error('craude', e)).then(r => (andando.delete(v), (v.fim = Date.now()), r && { ...r, t: v.fim }))
  }
  const antes = !!v.fim
  v.quem.add(c)
  c.gira()
  return v.p.then(r => {
    v.quem.delete(c)
    if (c.repo !== vez || c.fechada) return
    c.repo = r && { ...r, trouxe: antes ? 0 : r.trouxe, nota: torto(r) }
    c.gira()
  })
}

function solta(c) {
  for (const v of andando) {
    if (!v.quem.delete(c) || v.quem.size) continue
    v.parou = true
    if (v.para) v.para()
  }
}

function avisa(c) {
  const e = c.repo
  if (!e || !e.nota) return
  e.nota = false
  if (WIN) return
  try {
    CANCELA.diga(c.sid, 'repo', ingles(e))
  } catch (x) {
    console.error('craude', x)
  }
}

function passo(c, trabalham = () => []) {
  const e = c.repo
  if (!e || e.vai) return
  if (c.temConversa()) {
    e.viu = true
    if (c.pid) avisa(c)
  }
  if (e.trouxe && !e.ate && c.panel.visible) e.ate = Date.now() + PRAZO.some
  if (!torto(e) || e.viu || !c.vazia() || relendo.has(e)) return
  if (e.ocupada && !algum(e.raiz, trabalham)) return void confere(c, trabalham, true)
  if (marca(e) === e.sinal) return
  relendo.add(e)
  const v = { cwd: c.cwd, quem: new Set([c]) }
  andando.add(v)
  le(v, e).catch(x => console.error('craude', x)).then(n => {
    andando.delete(v)
    if (c.repo !== e || c.fechada || (n && n.falhou && !e.falhou)) return
    c.repo = n && { ...n, nota: e.nota && torto(n) }
    c.gira()
  })
}

function escolhe(c, op, trabalham) {
  const o = c.repo && opcoes(c.repo)[op]
  if (!o) return
  if (o.confere) return void confere(c, trabalham, true)
  if (o.txt) return c.manda(o.txt)
  c.repo.fechou = true
  c.gira()
}

module.exports = { PEDIDO, PRAZO, avisa, confere, escolhe, ingles, mostra, passo, solta }
