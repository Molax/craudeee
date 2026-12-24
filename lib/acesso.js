const DIA_S = 86400
const FOLGA_S = 3 * DIA_S
const AVISA_S = 7 * DIA_S

function le(txt) {
  try {
    const j = JSON.parse(txt)
    const t = Date.parse(j.loginExpiresAt) / 1000
    return typeof j.loggedIn === 'boolean' ? { dentro: j.loggedIn, fim: t > 0 ? t : 0 } : null
  } catch {
    return null
  }
}

function falta(a, agora) {
  if (!a) return ''
  if (!a.dentro) return 'está sem login'
  if (!a.fim || a.fim - agora > AVISA_S) return ''
  if (a.fim <= agora) return 'está com o login vencido'
  const d = Math.floor((a.fim - FOLGA_S - agora) / DIA_S)
  return d < 1 ? 'pode perder o login hoje' : `perde o login em ${d} ${d === 1 ? 'dia' : 'dias'}`
}

const dia = s => new Date(s * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })

module.exports = { AVISA_S, dia, falta, le }
