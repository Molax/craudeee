const cp = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { campo, mesmo, registro, vivo } = require('./leitor')

const LINUX = process.platform === 'linux'
const WIN = process.platform === 'win32'
const ID = /^[A-Za-z0-9][\w.-]{0,127}$/
const PRAZO = { passo: 8000, fora: 22000, comando: 20000, mata: 3000, ok: 60000 }
const AJUSTE = 'ajuste-x1-'

let base = ''
let dir = ''
const ativa = pastaAjuste => ((base = pastaAjuste), (dir = path.join(pastaAjuste, 'cancela')))
const pasta = () => dir

const PARE = 'The person cancelled this helper in the CRAUDE panel. Do not launch it again unless they ask.'
const SH = [
  '[ -d "$CRAUDE_CANCELA" ] || exec cat >/dev/null',
  'd=$(cat); h=${d%%\'"tool_input"\'*}',
  'v() { r=${h#*"\\"$1\\":\\""}; [ "$r" != "$h" ] || return 1; r=${r%%\\"*}; case $r in \'\'|*[!A-Za-z0-9_-]*) return 1;; esac; }',
  'v session_id || exit 0; s=$r; v hook_event_name || exit 0; e=$r',
  'if v agent_id; then',
  '  [ "$e" = PreToolUse ] && [ -f "$CRAUDE_CANCELA/$r" ] || exit 0',
  '  mkdir -p "$CRAUDE_CANCELA/dizer/$s" && : > "$CRAUDE_CANCELA/$r.cortado" && printf %s "The person cancelled the helper with agent id $r in the CRAUDE panel. It was stopped on purpose: do not launch it again, do not send it messages and do not do its task yourself unless they ask." > "$CRAUDE_CANCELA/dizer/$s/$r"',
  `  printf %s '${JSON.stringify({ continue: false, stopReason: PARE, hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: PARE } })}'`,
  '  exit 0',
  'fi',
  't=; for f in "$CRAUDE_CANCELA/dizer/$s"/*; do [ -f "$f" ] && t="$t$(cat "$f") " && rm -f "$f"; done',
  '[ -z "$t" ] || printf \'{"hookSpecificOutput":{"hookEventName":"%s","additionalContext":"%s"}}\' "$e" "$t"',
  'exit 0',
].join('\n')
const um = matcher => ({ ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command: SH, timeout: 5 }] })
const GANCHOS = { PreToolUse: um(), PostToolUse: um('Agent|Task'), UserPromptSubmit: um() }

const agente = id => (String(id).match(/(?:^|[\\/])agent-([\w-]+?)(?:\.jsonl)?$/) || [])[1]
function chave(a) {
  const [tipo, k] = a.onde ? [3, String(a.id)] : a.tipo === 'ajudante' ? [1, agente(a.id) || ''] : a.tipo === 'robo' ? [2, 'r-' + a.sid] : [0, '']
  return ID.test(k) ? { tipo, k } : undefined
}

const ligados = new Map()
function comGancho(pid) {
  if (WIN || !pid) return false
  const inicio = LINUX ? campo(pid, 19) : ''
  const g = ligados.get(pid)
  if (g && g[0] === inicio) return g[1]
  let sim = false
  try {
    const linha = LINUX ? fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8') : cp.execFileSync('ps', ['-ww', '-o', 'args=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    sim = linha.includes(path.join(base, AJUSTE))
  } catch {
    return false
  }
  ligados.set(pid, [inicio, sim])
  return sim
}

function qual(a, { fora, principal }) {
  const c = chave(a)
  if (!c || !dir) return undefined
  const pode = c.tipo === 3 ? Array.isArray(fora) && !!fora[0] : c.tipo === 2 ? LINUX && a.pid > 1 : comGancho(principal)
  return pode ? c : undefined
}

const le = k => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, k), 'utf8'))
  } catch {
    return undefined
  }
}
function grava(k, o) {
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, k), JSON.stringify(o))
}
const cortado = id => !!id && ID.test(id) && fs.existsSync(path.join(dir, id + '.cortado'))
function cancelado(a) {
  const c = chave(a)
  if (!c || !dir) return false
  return c.tipo === 1 ? cortado(c.k) : (le(c.k) || {}).st === 'ok'
}

function marca(a, como) {
  const c = qual(a, como)
  if (!c) return undefined
  if (c.tipo === 1 && cortado(c.k)) return { st: 'ok' }
  const o = le(c.k)
  if (!o) return {}
  const idade = Date.now() - o.t
  if (o.st === 'indo') return idade < (c.tipo === 3 ? PRAZO.fora : PRAZO.passo) ? { st: 'indo' } : { st: c.tipo === 1 ? 'passo' : 'nao' }
  if (o.st === 'nao') return { st: 'nao', diz: o.diz }
  return idade < PRAZO.ok ? { st: o.st, diz: o.diz } : {}
}

const recado = (sid, k) => (ID.test(sid || '') ? path.join(dir, 'dizer', sid, k) : '')
function diga(sid, k, txt) {
  const f = recado(sid, k)
  if (!f) return
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, JSON.stringify(txt).slice(1, -1))
}
const avisa = (sid, k, a) => diga(sid, k, `The person cancelled the background helper "${String(a.nome || '').replace(/\s+/g, ' ').slice(0, 80)}" (${a.onde ? `id ${a.id}, on ${a.onde}` : `claude -p, session ${a.sid}`}) in the CRAUDE panel. It was stopped on purpose: do not launch it again and do not do its task yourself unless they ask.`)
const cala = (sid, k) => recado(sid, k) && fs.rmSync(recado(sid, k), { force: true })

function arvore(pid) {
  const filhos = new Map()
  for (const n of fs.readdirSync('/proc')) {
    if (!/^\d+$/.test(n)) continue
    const pai = Number(campo(n, 1))
    if (pai) filhos.has(pai) ? filhos.get(pai).push(Number(n)) : filhos.set(pai, [Number(n)])
  }
  const todos = [pid]
  for (const p of todos) todos.push(...(filhos.get(p) || []))
  return todos.filter(p => p !== process.pid).map(p => [p, campo(p, 19)]).filter(x => x[1])
}
const resta = l => l.filter(([p, inicio]) => campo(p, 19) === inicio && campo(p, 0) !== 'Z')
const sinal = (l, s) => resta(l).forEach(([p]) => {
  try {
    process.kill(p, s)
  } catch {
  }
})

function mata(a, cfgs, fim) {
  const r = cfgs.map(c => registro(c, a.pid)).find(x => x && x.sessionId === a.sid)
  const agora = campo(a.pid, 19)
  if (!vivo(a.pid) || campo(a.pid, 0) === 'Z' || (r && r.procStart && agora && String(r.procStart) !== agora)) return fim('fim')
  if (!r || !r.procStart || !agora || !mesmo(r) || !/^sdk/.test(r.entrypoint || '')) return fim('nao', 'Não deu para confirmar que é o mesmo programa.')
  avisa(a.dono, 'r-' + a.sid, a)
  const l = arvore(r.pid)
  sinal(l, 'SIGTERM')
  const limite = Date.now() + PRAZO.mata
  let forcou = false
  const olha = () => {
    if (!resta(l).length) return fim('ok')
    if (Date.now() > limite) {
      if (forcou) return cala(a.dono, 'r-' + a.sid), fim('nao')
      forcou = true
      sinal(l, 'SIGKILL')
    }
    setTimeout(olha, 200)
  }
  setTimeout(olha, 100)
}

function chama(a, k, fora, fim) {
  const dono = a.tipo === 'robo' ? a.dono : a.sid
  avisa(dono, k, a)
  const acabou = (e, out) => {
    const rc = e ? e.code : 0
    const st = rc === 0 ? 'ok' : rc === 3 ? 'fim' : 'nao'
    if (st !== 'ok') cala(dono, k)
    fim(st, String(out || '').trim().split('\n')[0].slice(0, 200))
  }
  const [cmd, ...args] = fora.map(x => String(x).replace(/^~(?=\/)/, os.homedir()))
  try {
    cp.execFile(cmd, [...args, k], { timeout: PRAZO.comando, windowsHide: true, encoding: 'utf8', cwd: os.homedir() }, acabou)
  } catch (e) {
    acabou(e)
  }
}

function corta(a, { fora, principal, cfgs, feito }) {
  const c = qual(a, { fora, principal })
  if (!c) return
  const m = marca(a, { fora, principal })
  if (m.st && m.st !== 'nao') return
  grava(c.k, { t: Date.now(), st: 'indo' })
  const fim = (st, diz) => {
    grava(c.k, { t: Date.now(), st, diz })
    feito()
  }
  if (c.tipo === 2) mata(a, cfgs, fim)
  else if (c.tipo === 3) chama(a, c.k, fora, fim)
}

module.exports = { AJUSTE, GANCHOS, PRAZO, ativa, pasta, agente, chave, cancelado, cortado, comGancho, marca, corta, diga }
