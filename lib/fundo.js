const fs = require('fs')

const PEDACO = 4 << 20
const AGENDA = ['Monitor', 'ScheduleWakeup', 'CronCreate', 'Workflow']
const INTERESSA = new RegExp(`backgroundTaskId|async_launched|"name":"(${AGENDA.join('|')}|CronDelete)"|"task_id":|"taskId":|"humanSchedule":|"is_error":true`)
const DE_ANTES = /"name":"Cron(Create|Delete)"|"humanSchedule":|"is_error":true/
const MIN = 60000
const MES = 30 * 24 * 60 * MIN
const FOLGA = 2 * MIN
const lidos = new Map()

function quando(cron, t) {
  const c = String(cron).trim().split(/\s+/)
  for (let m = Math.floor(t / MIN) + 1, fim = m + MES / MIN; m <= fim; m++) {
    const d = new Date(m * MIN)
    if ([d.getMinutes(), d.getHours(), d.getDate(), d.getMonth() + 1, d.getDay()].every((n, i) => c[i] === '*' || Number(c[i]) === n)) return +d
  }
  return Infinity
}

function dura(x, t, fim, reabre) {
  if (x.type !== 'tool_use' || fim.has(x.id)) return 0
  const i = x.input || {}
  if (x.name === 'CronDelete') return fim.add(i.id), 0
  if (x.name === 'CronCreate') return reabre ? 0 : (String(i.recurring) === 'false' ? quando(i.cron, t) + FOLGA : t + MES) || Infinity
  if (x.name === 'ScheduleWakeup') {
    const vale = !fim.has('acorda') && String(i.stop) !== 'true'
    fim.add('acorda')
    return vale ? t + Math.min(3600, Math.max(60, i.delaySeconds)) * 1000 + FOLGA || Infinity : 0
  }
  return AGENDA.includes(x.name) ? Infinity : 0
}

function linha(l, t, fim, reabre) {
  for (const [, id] of l.matchAll(/<tool-use-id>([\w-]+)<\/tool-use-id>/g)) if (/<status>(completed|failed|killed|stopped)/.test(l)) fim.add(id)
  if (!INTERESSA.test(l)) return 0
  const o = JSON.parse(l)
  const r = o.toolUseResult || {}
  const b = ((o.message || {}).content || [])[0] || {}
  const da = r.task || r
  if (da.task_id && (r.task ? /^(completed|failed|killed|stopped)$/.test(da.status) : /stop/i.test(r.message))) return fim.add(da.task_id), 0
  if (o.type === 'assistant') return Math.max(0, ...o.message.content.map(x => dura(x, t, fim, reabre)))
  if (b.is_error || fim.has(r.taskId) || fim.has(r.id)) return fim.add(b.tool_use_id), 0
  const tarefa = r.backgroundTaskId || (r.status === 'async_launched' && r.agentId)
  return tarefa && !fim.has(tarefa) && !fim.has(b.tool_use_id) ? Infinity : 0
}

function fundo(arq, desde, reabre) {
  if (!arq) return false
  try {
    const { size } = fs.statSync(arq)
    const k = arq + (reabre ? '|' : '')
    const c = lidos.get(k)
    if (c && c.size === size && c.desde === desde && (!c.ate || c.ate > Date.now())) return !!c.ate
    const ate = le(arq, size, desde || 0, reabre)
    lidos.set(k, { size, desde, ate })
    return !!ate
  } catch {
    return true
  }
}

function le(arq, size, desde, reabre) {
  const fd = fs.openSync(arq, 'r')
  const fim = new Set()
  const agora = Date.now()
  try {
    let velhas = false
    let resto = Buffer.alloc(0)
    for (let ate = size; ate > 0;) {
      const de = Math.max(0, ate - PEDACO)
      const b = Buffer.alloc(ate - de)
      fs.readSync(fd, b, 0, b.length, de)
      const tudo = Buffer.concat([b, resto])
      const corte = de ? tudo.indexOf(10) + 1 : 0
      if (de && !corte) resto = tudo
      else {
        resto = tudo.subarray(0, corte)
        const fora = velhas && !tudo.includes('CronCreate') && !tudo.includes('CronDelete') && !tudo.includes('humanSchedule')
        for (const l of fora ? [] : tudo.toString('utf8', corte).split('\n').reverse()) {
          if (!l) continue
          const t = Date.parse((l.match(/"timestamp":"([^"\\]{19,35})"/) || [])[1])
          velhas = velhas || t < desde
          if (velhas && (reabre || t < agora - MES)) return 0
          if (velhas && !DE_ANTES.test(l)) continue
          let ate
          try {
            ate = linha(l, t, fim, reabre)
          } catch (e) {
            if (!velhas) throw e
          }
          if (ate > agora) return ate
        }
      }
      ate = de
    }
    return 0
  } finally {
    fs.closeSync(fd)
  }
}

module.exports = { fundo }
