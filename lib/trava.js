const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const { json } = require('./contas')
const { campo, mesmo } = require('./leitor')

const meu = d => !!d && d.pid === process.pid && mesmo(d)
const liga = (de, para) => {
  try {
    fs.linkSync(de, para)
    return true
  } catch (e) {
    if (e.code !== 'EEXIST') throw e
    return false
  }
}

function pega(arq, vale = Infinity) {
  const velha = () => process.platform !== 'linux' && Date.now() - fs.statSync(arq, { throwIfNoEntry: false })?.mtimeMs > vale
  const meio = arq + '.' + crypto.randomBytes(6).toString('hex')
  const faxina = arq + '.faxina'
  fs.mkdirSync(path.dirname(arq), { recursive: true, mode: 0o700 })
  fs.writeFileSync(meio, JSON.stringify({ pid: process.pid, procStart: campo(process.pid, 19) }), { mode: 0o600 })
  try {
    for (let n = 0; n < 20; n++) {
      if (liga(meio, arq)) return true
      const d = json(arq)
      if (d && mesmo(d) && !velha()) return meu(d)
      if (liga(meio, faxina)) {
        const x = json(arq)
        if ((x && !mesmo(x)) || velha()) fs.rmSync(arq, { force: true })
        fs.rmSync(faxina, { force: true })
      } else {
        const f = json(faxina)
        if (f && !mesmo(f)) fs.rmSync(faxina, { force: true })
      }
    }
    return false
  } finally {
    fs.rmSync(meio, { force: true })
  }
}

const larga = arq => meu(json(arq)) && fs.rmSync(arq, { force: true })

module.exports = { larga, pega }
