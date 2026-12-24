const fs = require('fs')

const olhos = new Map()

function olha(dir, nome, f) {
  let o = olhos.get(dir)
  if (!o) {
    o = { quem: new Map() }
    try {
      o.olho = fs.watch(dir, (_, n) => {
        for (const g of n == null ? [...o.quem.values()].flatMap(s => [...s]) : [...(o.quem.get(String(n)) || [])]) g()
      })
    } catch {
      return undefined
    }
    o.olho.on('error', () => (o.olho.close(), olhos.delete(dir), (o.morto = true)))
    olhos.set(dir, o)
  }
  if (!o.quem.has(nome)) o.quem.set(nome, new Set())
  o.quem.get(nome).add(f)
  return {
    vale: () => !o.morto,
    para() {
      const s = o.quem.get(nome)
      if (s && s.delete(f) && !s.size) o.quem.delete(nome)
      if (o.quem.size || o.morto) return
      o.morto = true
      o.olho.close()
      olhos.delete(dir)
    },
  }
}

module.exports = { olha, olhos }
