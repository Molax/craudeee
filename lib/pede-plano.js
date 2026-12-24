const fs = require('fs')
const path = require('path')
const { jsonFixo } = require('./contas')

const PLANO = 'ExitPlanMode'
const DEMORA_MS = 3000
const GANCHO = { matcher: PLANO, hooks: [{ type: 'command', timeout: 86400, command: 'cat > /dev/null; [ -z "$CRAUDE_PERGUNTA" ] || { f="${CRAUDE_PERGUNTA%.json}-plano"; rm -f "$f" "$f.json"; mkfifo "$f" && cat "$f" > /dev/null && cat "$f.json"; rm -f "$f.json"; } 2>/dev/null || :' }] }
const DISSE = 'The user read the plan and wants it changed. Stay in plan mode, change the plan and present it again. To tell you how to proceed, the user said:\n'

const SEM_AUTO = /(opus|sonnet)-4-([0-5]\b|\d{8})|haiku-(4|5-[0-4])|claude-3/
function modos(c) {
  const ajustes = [path.join(c.cfg, 'settings.json'), ...['settings.json', 'settings.local.json'].map(n => path.join(c.cwd, '.claude', n))].map(a => jsonFixo(a) || {})
  const semAuto = SEM_AUTO.test(c.ajuste().modelo) || ajustes.some(s => [s.disableAutoMode, (s.permissions || {}).disableAutoMode].includes('disable'))
  return [...new Set([c.nasceuModo === 'bypassPermissions' ? 'bypassPermissions' : semAuto ? 'acceptEdits' : 'auto', 'acceptEdits', 'default'])]
}

function pedido(c, pendente) {
  let fim = c.lidoPerm || 0
  let achei
  for (const l of fs.readFileSync(c.arqPerg.replace(/\.json$/, '-p.json')).subarray(fim).toString().split('\n')) {
    fim += Buffer.byteLength(l) + 1
    const o = l && JSON.parse(l)
    if (!o || o.session_id !== c.sid) continue
    if (o.tool_name === PLANO) achei = { fim, entrada: o.tool_input, txt: o.tool_input.plan }
    else if (achei && !pendente) achei = undefined
  }
  return achei && String(achei.txt || '').trim() ? achei : undefined
}

function texto(p) {
  try {
    const { mtimeMs } = fs.statSync(p.entrada.planFilePath)
    if (mtimeMs !== p.m) {
      const t = fs.readFileSync(p.entrada.planFilePath, 'utf8')
      if (t.trim()) p.txt = t
      p.m = mtimeMs
    }
  } catch {}
  return p.txt
}

function le(c) {
  if (c.reg.waitingFor !== 'permission prompt' || !c.arqPerg) return undefined
  const ult = c.leitor.itens.filter(i => i.k === 'passo' && i.plano).at(-1)
  const feito = !!ult && !c.leitor.pend.has(ult.id)
  if (c.plano && feito && ult.id !== c.plano.velho) {
    c.lidoPerm = c.plano.fim
    solta(c)
  }
  if (!c.plano) {
    let novo
    try {
      novo = pedido(c, ult && !feito)
    } catch {}
    if (!novo) return undefined
    c.plano = { ...novo, velho: feito ? ult.id : '', ops: modos(c) }
  }
  const p = c.plano
  c.vistoPerm = p.fim
  const calado = desde => (Date.now() - desde > DEMORA_MS ? { tipo: 'terminal' } : null)
  if (p.falhou) return { tipo: 'terminal' }
  if (p.foi) return calado(p.foi)
  if (!p.fd) {
    const cano = c.arqPerg.replace(/\.json$/, '-plano')
    try {
      p.fd = fs.openSync(cano, fs.constants.O_WRONLY | fs.constants.O_NONBLOCK)
      fs.rmSync(cano)
    } catch {
      return calado(c.esperaDesde)
    }
  }
  const txt = texto(p)
  const dentro = !!ult && !feito
  return { tipo: 'plano', id: 'plano-' + p.fim, ops: p.ops, arq: p.entrada.planFilePath, mudou: txt.trim() !== p.entrada.plan.trim(), dentro, txt: dentro && ult.txt.trim() === txt.trim() ? '' : txt }
}

function responde(c, p, m) {
  const decide = m.op === 'muda' ? { behavior: 'deny', message: DISSE + m.txt }
    : m.op === 'para' ? { behavior: 'deny', message: 'The user is not ready to approve the plan. Wait for the next message.', interrupt: true }
    : p.ops.includes(m.op) && { behavior: 'allow', updatedInput: { ...c.plano.entrada, plan: c.plano.txt }, updatedPermissions: [{ type: 'setMode', mode: m.op, destination: 'session' }] }
  if (!decide) return
  try {
    fs.writeFileSync(c.arqPerg.replace(/\.json$/, '-plano.json'), JSON.stringify({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: decide } }), { mode: 0o600 })
    fs.writeSync(c.plano.fd, '\n')
  } catch {
    c.plano.falhou = true
    if (m.txt) c.devolve({ txt: m.txt })
    return c.passo()
  }
  fs.closeSync(c.plano.fd)
  Object.assign(c.plano, { fd: 0, foi: Date.now() })
  c.lidoPerm = c.plano.fim
  if (decide.behavior === 'allow') {
    c.leitor.modo = m.op
    if (c.fixo) c.fixo = { ...c.fixo, modo: undefined }
  }
  c.passo()
}

function solta(c) {
  if (c.plano && c.plano.fd) fs.closeSync(c.plano.fd)
  c.plano = undefined
}

module.exports = { GANCHO, le, responde, solta }
