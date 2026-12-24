const fs = require('fs')
const path = require('path')
const { BASE, CASA, json } = require('./contas')

function raiz(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    const g = path.join(d, '.git')
    if (fs.existsSync(g)) {
      const m = fs.statSync(g).isFile() && /^gitdir: (.+)[\\/]\.git[\\/]worktrees[\\/]/m.exec(fs.readFileSync(g, 'utf8'))
      return { repo: true, dir: m ? path.resolve(d, m[1]) : d }
    }
    if (path.dirname(d) === d) return { repo: false, dir }
  }
}

const arqLogin = cfg => path.join(cfg === BASE ? CASA : cfg, '.claude.json')
function aceita(cfg, onde) {
  const p = (json(arqLogin(cfg)) || {}).projects || {}
  for (let d = onde.dir; ; d = path.dirname(d)) {
    if ((p[d.replace(/\\/g, '/')] || {}).hasTrustDialogAccepted) return true
    if (onde.repo || path.dirname(d) === d) return false
  }
}

function confianca(cfg, cwd, contas) {
  const onde = raiz(cwd)
  if (aceita(cfg, onde)) return 'sim'
  return contas.some(c => c !== cfg && aceita(c, onde)) ? 'outra' : 'nao'
}

function estreia(cfg) {
  if ((json(arqLogin(cfg)) || {}).hasCompletedOnboarding) return false
  try {
    return !fs.readdirSync(path.join(cfg, 'projects')).length
  } catch {
    return true
  }
}

module.exports = { arqLogin, confianca, estreia, raiz }
