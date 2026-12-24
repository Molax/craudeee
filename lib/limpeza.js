const fs = require('fs')
const fsp = fs.promises
const path = require('path')

const { vivo, vivoDe } = require('./leitor')

const DIA = 86400000

async function emUso(notas) {
  const usa = []
  for (const p of await fsp.readdir('/proc').catch(() => [])) {
    if (!/^\d+$/.test(p)) continue
    const env = await fsp.readFile(`/proc/${p}/environ`, 'utf8').catch(() => '')
    const l = env.split('\0').find(x => x.startsWith('CRAUDE_PERGUNTA='))
    if (l) usa.push(l.slice(16))
  }
  for (const n of notas ? await fsp.readdir(notas).catch(() => []) : []) {
    try {
      for (const f of JSON.parse(await fsp.readFile(path.join(notas, n), 'utf8')).voltam || []) if (f.de && (vivo(f.pid) || vivoDe(f.cfg, f.sid))) usa.push(f.de.arqPerg, f.de.bilhete)
    } catch {}
  }
  return usa.filter(Boolean).map(f => path.basename(f, '.json'))
}

async function velhos(d, re, ms, usa = []) {
  let foram = 0
  for (const n of await fsp.readdir(d).catch(() => [])) {
    if (!re.test(n) || usa.some(u => n.startsWith(u))) continue
    const p = path.join(d, n)
    const st = await fsp.lstat(p).catch(() => undefined)
    if (st && st.isFile() && Date.now() - st.mtimeMs > ms) await fsp.rm(p, { force: true }).then(() => foram++, () => {})
  }
  return foram
}

async function limpa({ imagens, perguntas, dias, notas }) {
  return (await velhos(imagens, /^\d{10,}\.(png|jpg|gif|webp|\w{2,5})$/, Math.max(30, dias || 0) * DIA)) + (await velhos(perguntas, /^fila-[\w-]+\.json$/, Math.max(30, dias || 0) * DIA)) + (await velhos(perguntas, /^(pergunta-[\w-]+\.json|vez-[\w-]+)$/, DIA, await emUso(notas))) + (await velhos(path.join(perguntas, 'cancela'), /./, 7 * DIA))
}

module.exports = { limpa }
