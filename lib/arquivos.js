const cp = require('child_process')
const fs = require('fs')
const path = require('path')

const FORA = ['node_modules', '.git', 'dist', 'build', '.venv']
const MAX = 5000

const limpo = q => q.normalize().replace(/[^\p{L}\p{N} ._/@+-]/gu, '').split('/').filter(Boolean)
const solto = p => `*${p}*`.replace(/[^\x00-\x7f]+/g, '*').replace(/\*+/g, '*')
const padrao = q => '**/' + (limpo(q).map(p => solto(p).replace(/[a-z]/gi, c => `[${c.toLowerCase()}${c.toUpperCase()}]`)).join('/**/') || '*')

function rg(raizDoEditor) {
  const exe = process.platform === 'win32' ? 'rg.exe' : 'rg'
  const daqui = `${process.platform}-${process.arch}`
  for (const n of ['node_modules', 'node_modules.asar.unpacked'])
    for (const r of ['@vscode/ripgrep/bin', `@vscode/ripgrep-universal/bin/${daqui}`, `@cursor/ripgrep-${daqui}/bin`]) {
      const p = path.join(raizDoEditor || '', n, r, exe)
      if (fs.existsSync(p)) return p
    }
  if (!raizDoEditor) return (process.env.PATH || '').split(path.delimiter).map(d => path.join(d, exe)).find(p => path.isAbsolute(p) && fs.existsSync(p)) || (process.platform === 'win32' ? undefined : 'find')
}

const comFind = q => {
  const l = limpo(q)
  if (!l.length) l.push('')
  return ['.', '(', ...FORA.flatMap((f, i) => [...(i ? ['-o'] : []), '-name', f]), ')', '-prune', '-o', '-type', 'f', '-iname', solto(l.at(-1)), '-ipath', ['.', ...l.map(solto)].join('/'), '-print']
}

function procura(exe, cwd, q, max = q ? MAX : 200) {
  const args = exe === 'find' ? comFind(q) : ['--files', '--no-messages', '--no-config', '-g', padrao(q), ...FORA.flatMap(f => ['-g', '!**/' + f])]
  const p = cp.spawn(exe, args, { cwd, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true })
  const nomes = []
  let resto = ''
  let falhou = false
  const fim = new Promise(ok => {
    p.stdout.setEncoding('utf8').on('data', d => {
      const l = (resto + d).split(/\r?\n/)
      resto = l.pop()
      nomes.push(...l.map(a => a.replace(/^\.\//, '')))
      if (nomes.length >= max) p.kill()
    })
    p.on('error', () => ((falhou = true), ok([])))
    p.on('close', c => {
      falhou = falhou || (c > 1 && !nomes.length)
      ok(ordena(nomes.slice(0, max), q))
    })
  })
  return { fim, para: () => p.kill(), falhou: () => falhou }
}

function ordena(l, q) {
  const n = q.normalize().split('/').pop().toLowerCase()
  const tem = new RegExp(limpo(q).map(p => p.replace(/[.+]/g, '\\$&')).join('.*[\\\\/].*') + '[^\\\\/]*$', 'iu')
  const nota = a => (path.basename(a).normalize().toLowerCase().startsWith(n) ? 0 : 1e4) + a.length
  return l.filter(a => tem.test(a.normalize())).map(a => [nota(a), a]).sort((a, b) => a[0] - b[0]).map(x => x[1])
}

module.exports = { FORA, ordena, padrao, procura, rg }
