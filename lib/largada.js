const fs = require('fs')

const LE = 3 << 20
const POR_TOKEN = 2.8
const tam = v => (v === undefined ? 0 : typeof v === 'string' ? v.length : JSON.stringify(v).length)
const texto = c => (typeof c === 'string' ? c.length : (Array.isArray(c) ? c : []).reduce((t, b) => t + tam(b && b.text), 0))

function mede(txt) {
  let regras = 0, habilidades = 0, conectores = 0, forma = 0, corpo = 0, total = 0, maior = { n: 0 }
  for (const l of txt.split('\n')) {
    let o
    try {
      o = JSON.parse(l)
    } catch {
      continue
    }
    const a = o.attachment || {}, m = o.message || {}
    if (a.type === 'instructions') for (const f of Array.isArray(a.files) ? a.files : []) {
      const n = tam(f && f.content)
      regras += n
      if (n > maior.n) maior = { n, path: f.path }
    }
    if (a.type === 'skill_listing') habilidades += tam(a.content)
    if (a.type === 'agent_listing_delta') habilidades += tam(a.addedLines)
    if (o.type === 'api-request-shape' && !forma && o.shape) {
      forma = tam(o.shape.system) + tam(o.shape.tools)
      for (const t of Array.isArray(o.shape.tools) ? o.shape.tools : []) if (/^mcp__/.test((t || {}).name)) conectores += tam(t)
    }
    if (o.type === 'api-request-blob') corpo += texto(m.content)
    if (o.type === 'assistant' && !o.isSidechain && m.usage && m.model !== '<synthetic>') {
      total = (m.usage.input_tokens || 0) + (m.usage.cache_read_input_tokens || 0) + (m.usage.cache_creation_input_tokens || 0)
      break
    }
  }
  if (!total) return undefined
  const por = forma && corpo ? Math.max(2, Math.min(5, (forma + corpo) / total)) : POR_TOKEN
  const partes = Object.fromEntries(Object.entries({ regras, conectores, habilidades }).map(([k, v]) => [k, Math.round(v / por)]))
  const soma = Object.values(partes).reduce((t, n) => t + n, 0)
  return soma && soma <= total ? { total, partes: { ...partes, resto: total - soma }, arquivo: maior.path } : { total }
}

async function largada(arq) {
  const f = await fs.promises.open(arq, 'r').catch(() => undefined)
  if (!f) return undefined
  try {
    const b = Buffer.allocUnsafe(LE)
    return mede(b.toString('utf8', 0, (await f.read(b, 0, LE, 0)).bytesRead))
  } finally {
    await f.close()
  }
}

module.exports = { largada, mede }
