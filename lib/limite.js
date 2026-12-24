const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { json } = require('./contas')

const SEMANA_S = 7 * 86400
const RITMO_S = 2 * 3600
const MARCA_S = 60

const pastaLeitura = dir => path.join(dir, 'leituras')
const sigla = cfg => crypto.createHash('sha1').update(cfg).digest('hex').slice(0, 12)
const arqLeitura = (pasta, cfg, id) => path.join(pasta, `${sigla(cfg)}-${id}.json`)

function linha(cfg, win = process.platform === 'win32') {
  const dela = (json(path.join(cfg, 'settings.json')) || {}).statusLine || {}
  const sua = dela.type === 'command' && dela.command ? dela.command : ''
  const command = win
    ? `powershell -NoProfile -ExecutionPolicy Bypass -File "${path.join(__dirname, 'limite.ps1').replace(/\\/g, '/')}"`
    : `e=$(cat); [ -z "$CRAUDE_LIMITE" ] || { printf %s "$e" > "$CRAUDE_LIMITE.tmp" && mv -f "$CRAUDE_LIMITE.tmp" "$CRAUDE_LIMITE"; } 2>/dev/null; ${sua ? `printf %s "$e" | (\n${sua}\n)` : ':'}`
  return { statusLine: { ...dela, type: 'command', command }, sua }
}

class Limites {
  constructor(arq) {
    this.arq = arq
    this.d = json(arq) || {}
    this.respondeu = new Map()
  }

  colhe(pasta, mapa, agora) {
    let nomes
    try {
      nomes = fs.readdirSync(pasta).filter(n => n.endsWith('.json'))
    } catch {
      return
    }
    if (!nomes.length) return
    const de = Object.fromEntries(Object.entries(mapa).map(([cfg, id]) => [sigla(cfg), id]))
    let mudou = false
    for (const n of nomes) {
      const f = path.join(pasta, n)
      const meu = f + '.' + process.pid
      try {
        fs.renameSync(f, meu)
      } catch {
        continue
      }
      const j = json(meu)
      fs.rmSync(meu, { force: true })
      const id = de[n.split('-')[0]]
      if (j && id && this.recebe(id, j, agora)) mudou = true
    }
    if (mudou) this.grava()
  }

  recebe(id, j, agora) {
    const r = j.rate_limits
    if (!r || !(r.seven_day || r.five_hour)) return false
    const parte = q => (q && Number.isFinite(q.used_percentage) ? { pct: q.used_percentage, zera: Number(q.resets_at) || null } : null)
    const semana = parte(r.seven_day)
    const s = (this.d[id] = this.d[id] || { hist: [] })
    const gasto = Number((j.cost || {}).total_api_duration_ms) || 0
    const antes = this.respondeu.get(j.session_id)
    this.respondeu.set(j.session_id, gasto)
    const nova = antes !== undefined && gasto > 0 && gasto !== antes
    if (!nova && s.semana && semana && s.semana.zera > agora) {
      const d = (semana.zera || 0) - s.semana.zera
      if (d < -3600 || (d < 3600 && semana.pct <= s.semana.pct)) return false
    }
    Object.assign(s, { semana: semana || s.semana, cinco: parte(r.five_hour), ok: agora }  )
    s.hist = s.hist || []
    if (!semana) return true
    const ult = s.hist[s.hist.length - 1]
    if (ult && semana.pct < ult[1] - 1) s.hist = []
    if (ult && s.hist.length > 1 && agora - s.hist[s.hist.length - 2][0] < MARCA_S) s.hist.pop()
    s.hist.push([Math.round(agora), semana.pct])
    while (s.hist.length > 2 && s.hist[1][0] < agora - RITMO_S) s.hist.shift()
    return true
  }

  grava() {
    const tmp = this.arq + '.' + process.pid
    fs.writeFileSync(tmp, JSON.stringify(this.d))
    fs.renameSync(tmp, this.arq)
  }

  ver(id, agora) {
    const s = this.d[id]
    if (!s || !s.semana) return { limite: null, cinco: null, previsao: { agora: { ph: 0, acaba: null } }, mudo: true }
    const vira = (q, ciclo) => (q && q.zera && q.zera <= agora ? { pct: 0, zera: ciclo ? q.zera + ciclo : null } : q)
    const l = vira(s.semana, SEMANA_S)
    const c = vira(s.cinco, 0)
    const limite = { ...l, idade_min: Math.floor((agora - s.ok) / 60) }
    const h = s.hist
    const vao = h.length > 1 ? (h[h.length - 1][0] - h[0][0]) / 3600 : 0
    const passou = l.zera ? (agora - (l.zera - SEMANA_S)) / 3600 : 0
    const ph = vao >= 0.5 ? (h[h.length - 1][1] - h[0][1]) / vao : passou > 1 ? l.pct / passou : 0
    const falta = l.zera ? Math.max(0, (l.zera - agora) / 3600) : 0
    const acaba = ph > 0 && l.pct < 100 && l.pct + ph * falta >= 100 ? Math.round(agora + ((100 - l.pct) / ph) * 3600) : null
    return { limite, cinco: c && c.zera ? c : null, previsao: { agora: { ph, acaba } } }
  }
}

function fuso(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(ms).map(x => [x.type, Number(x.value)]))
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms) / 60000)
}

const MESES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function barreira(txt, t) {
  const m = txt.match(/hit your (?:\w+'s )?([\w-]+)(?: \w+)*? (?:limit|budget)/i) || (/limit reached/i.test(txt) && [0, 'usage'])
  if (!m) return null
  const q = m[1].toLowerCase()
  const tipo = /spend|budget/i.test(txt) ? 'gasto' : /^(session|5-hour)$/.test(q) ? 'cinco' : q === 'weekly' ? 'semana' : /^(opus|sonnet|haiku|fable)$/.test(q) ? 'modelo' : 'conta'
  const r = txt.match(/resets (?:at )?(?:([a-z]{3})[a-z]* (\d+),? (?:at )?)?(\d+)(?::(\d+))? ?(am|pm)(?: \(([^)]+)\))?/i)
  let volta = 0
  if (r) {
    let tz = r[6]
    try {
      fuso(t, tz)
    } catch {
      tz = undefined
    }
    const la = new Date(t + fuso(t, tz) * 60000)
    const mes = r[1] ? MESES.indexOf(r[1].toLowerCase()) : la.getUTCMonth()
    const em = (ano, dia) => {
      const v = Date.UTC(ano, mes, dia, (Number(r[3]) % 12) + (r[5].toLowerCase() === 'pm' ? 12 : 0), Number(r[4] || 0))
      return v - fuso(v, tz) * 60000
    }
    volta = em(la.getUTCFullYear(), r[2] ? Number(r[2]) : la.getUTCDate())
    if (volta <= t) volta = r[1] ? em(la.getUTCFullYear() + 1, Number(r[2])) : em(la.getUTCFullYear(), la.getUTCDate() + 1)
    volta = Math.round(volta / 1000)
  }
  return { tipo, volta, ...(tipo === 'modelo' ? { modelo: m[1][0].toUpperCase() + q.slice(1) } : {}) }
}

module.exports = { Limites, arqLeitura, barreira, linha, pastaLeitura }
