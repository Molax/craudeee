const fs = require('fs')

const MAIS = 100000
const FIM = 900000
const RENOVA_MS = 30000
const GANCHO = { PreCompact: [{ matcher: 'auto', hooks: [{ type: 'command', command: '[ -n "$CRAUDE_PERGUNTA" ] && [ -n "$(find "${CRAUDE_PERGUNTA%.json}-segura" -mmin -2 2>/dev/null)" ] && exit 2; exit 0', timeout: 5 }] }] }

const vale = (ajudantes, ctx, teto) => ajudantes > 0 && teto > 167000 && ctx < Math.min(teto + MAIS, FIM)

function passo(c, g, agora = Date.now()) {
  if (!c.arqPerg) return
  const arq = c.arqPerg.replace(/\.json$/, '-segura'), sim = !!c.pid && vale(g.ajudantes, c.leitor.ctx, g.teto)
  if (sim ? agora - (c.segurou || 0) < RENOVA_MS : c.segurou === 0) return
  c.segurou = sim ? agora : 0
  if (sim) fs.writeFileSync(arq, '')
  else fs.rmSync(arq, { force: true })
}

module.exports = { GANCHO, passo, vale }
