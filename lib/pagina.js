const fs = require('fs')
const path = require('path')
const { noDisco } = require('./leitor')

const PAGINA_MAX = 2 << 20
const UMA_MAX = 1 << 20
const TUDO_MAX = 4 << 20
const TIPO = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg', '.gif': 'gif', '.webp': 'webp', '.svg': 'svg+xml', '.avif': 'avif' }

const feitas = new Map()
function pagina(arq) {
  const { size, mtimeMs } = fs.statSync(arq)
  if (size > PAGINA_MAX) return ''
  const ja = feitas.get(arq)
  if (ja && ja.mtimeMs === mtimeMs && Date.now() - ja.t < 60000) return ja.txt
  const txt = monta(fs.readFileSync(arq, 'utf8'), path.dirname(arq))
  feitas.delete(arq)
  feitas.set(arq, { mtimeMs, t: Date.now(), txt })
  if (feitas.size > 6) feitas.delete(feitas.keys().next().value)
  return txt
}

function monta(html, raiz) {
  let sobra = TUDO_MAX
  const le = (ref, dir, serve) => {
    let r = ref.trim().replace(/&amp;/g, '&').replace(/[?#].*$/, '')
    if (!r || /^([a-z][a-z\d+.-]*:|[\\/]{2})/i.test(r)) return
    try {
      r = decodeURIComponent(r)
      const f = r.startsWith('/') ? path.join(raiz, r) : path.resolve(dir, r)
      if (!serve(path.extname(f).toLowerCase())) return
      const s = fs.statSync(f)
      if (!s.isFile() || s.size > Math.min(UMA_MAX, sobra)) return
      sobra -= s.size
      return { f, b: fs.readFileSync(f) }
    } catch {}
  }
  const foto = (ref, dir) => {
    const x = le(ref, dir, e => e in TIPO)
    return x && `data:image/${TIPO[path.extname(x.f).toLowerCase()]};base64,${x.b.toString('base64')}`
  }
  const urls = (css, dir) => css.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/gi, (tudo, _, ref) => { const d = foto(ref, dir); return d ? `url(${d})` : tudo })
  return html
    .replace(/<link\b[^>]*>/gi, tag => {
      const href = /\brel\s*=\s*["']?stylesheet/i.test(tag) && tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
      const x = href && le(href[1] || href[2] || href[3] || '', raiz, e => e === '.css')
      return x ? `<style>${urls(x.b.toString('utf8'), path.dirname(x.f)).replace(/<\/style/gi, '<\\/style')}</style>` : tag
    })
    .replace(/<img\b[^>]*>/gi, tag => tag.replace(/(\ssrc\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i, (tudo, a, x, y, z) => { const d = foto(x || y || z || '', raiz); return d ? `${a}"${d}"` : tudo }))
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, a, css, z) => a + urls(css, raiz) + z)
}

const LE_MAX = 256 << 10
const LINHAS_MAX = 400
const LINHA_MAX = 500
const SEGREDO = /^\.env|\.env$|^id_|\.(pem|key|token|p12|pfx|ppk|kdbx|jks|keystore)$|^\.(netrc|npmrc|pypirc|pgpass)$|secret|senha|passw|credential/i
const COFRE = /[\\/]\.(ssh|secrets|aws|gnupg)[\\/]/i
const secreto = arq => SEGREDO.test(path.basename(arq)) || COFRE.test(arq)

function compara(a, b) {
  const L = b.length + 1
  const q = a.length * b.length <= 1e6 && new Uint16Array((a.length + 1) * L)
  if (q) for (let m = a.length - 1; m >= 0; m--) for (let n = b.length - 1; n >= 0; n--) q[m * L + n] = a[m] === b[n] ? q[(m + 1) * L + n + 1] + 1 : Math.max(q[(m + 1) * L + n], q[m * L + n + 1])
  const sai = []
  let m = 0, n = 0
  while (m < a.length || n < b.length) {
    if (q && m < a.length && a[m] === b[n]) sai.push(b[n++]), m++
    else if (m < a.length && (n === b.length || !q || q[(m + 1) * L + n] >= q[m * L + n + 1])) sai.push(['-', a[m++]])
    else sai.push(['+', b[n++]])
  }
  return sai
}

function ondeEsta(t, para, lin) {
  let melhor = -1, perto = Infinity, L = 1, k = 0
  for (let i = t.indexOf(para); i >= 0; i = t.indexOf(para, i + 1)) {
    for (; k < i; k++) if (t[k] === '\n') L++
    const longe = lin ? Math.abs(L - lin) : 0
    if (longe >= perto) break
    melhor = i, perto = longe
  }
  return melhor
}

function marca(t, dif, lin, intacto) {
  const [deCurto, paraCurto] = [dif.de, dif.para].map(x => x.endsWith('\n…'))
  const [de, para] = [dif.de, dif.para].map(x => (x.endsWith('\n…') ? x.slice(0, x.lastIndexOf('\n', x.length - 3)) || x.slice(0, -2) : x))
  const ls = t.split('\n')
  if (!para) return lin && intacto ? [[...ls.slice(0, lin - 1), ...de.replace(/\n$/, '').split('\n').map(x => ['-', x]), ...ls.slice(lin - 1)], lin - 1] : undefined
  const i = ondeEsta(t, para, lin)
  if (i < 0) return
  const f = i + para.length
  const a = i && t.lastIndexOf('\n', i - 1) + 1
  const b = (t.indexOf('\n', f) + 1 || t.length + 1) - 1
  const novo = t.slice(a, b).split('\n')
  let meio = compara((t.slice(a, i) + de + t.slice(f, b)).split('\n'), novo)
  const fim = meio.map(x => typeof x).lastIndexOf('string')
  meio = meio.flatMap((x, n) => (n < fim || typeof x === 'string' ? [x] : x[0] === '-' ? (paraCurto ? [] : [x]) : [deCurto ? x[1] : x]))
  const antes = t.slice(0, a).split('\n').length - 1
  return [[...ls.slice(0, antes), ...meio, ...ls.slice(antes + novo.length)], antes + Math.max(0, meio.findIndex(x => typeof x !== 'string'))]
}

function texto(arq, st, p, r) {
  const b = Buffer.alloc(Math.min(st.size, LE_MAX))
  const fd = fs.openSync(arq, 'r')
  let n
  try {
    n = fs.readSync(fd, b, 0, b.length, 0)
  } finally {
    fs.closeSync(fd)
  }
  if (b.subarray(0, 8000).includes(0)) return { tipo: 'nada', diz: 'Não é um arquivo de texto' }
  const parte = st.size > LE_MAX
  let t = b.toString('utf8', 0, n).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
  if (parte) t = t.slice(0, t.lastIndexOf('\n') + 1) || t.replace(/\ufffd+$/, '')
  const mudou = p.dif && p.dif.de && r && !r.erro
  const m = mudou && marca(t, p.dif, r.lin, st.mtimeMs <= r.t + 2000)
  const [l, alvo] = m || [t.split('\n'), -1]
  if (l.at(-1) === '') l.pop()
  const de = Math.max(0, Math.min(alvo - 100, l.length - LINHAS_MAX))
  return {
    tipo: 'txt',
    ...(/\.(md|markdown)$/i.test(arq) ? { como: 'md' } : /\.(csv|tsv)$/i.test(arq) ? { como: 'csv' } : {}),
    l: l.slice(de, de + LINHAS_MAX).map(x => (typeof x === 'string' ? [' ', x] : x)).map(([c, x]) => [c, x.length > LINHA_MAX ? x.slice(0, LINHA_MAX) + ' …' : x]),
    alvo: alvo < 0 ? -1 : alvo - de,
    resto: l.slice(de + LINHAS_MAX).filter(x => x[0] !== '-' || typeof x === 'string').length,
    ...(parte ? { parte } : mudou && !m ? { depois: true } : {}),
  }
}

function pasta(arq, cwd, casa) {
  const d = path.dirname(arq), r = path.relative(cwd, d)
  const s = !r.startsWith('..') && !path.isAbsolute(r) ? r : (d + path.sep).startsWith(casa + path.sep) ? '~' + d.slice(casa.length) : d
  const l = s.split(/[\\/]/)
  return l.length > 4 ? '…/' + l.slice(-3).join('/') : s
}

const lidos = new Map()
function doPasso(itens, id, cwd, casa) {
  const p = itens.find(i => i.k === 'passo' && i.id === id)
  if (!p || !p.det || !/^(leitura|edição)$/.test(p.grupo)) return
  const r = itens.find(i => i.k === 'res' && i.id === id)
  const arq = noDisco(p.det, cwd, casa)
  const v = { arq, nome: path.basename(arq || p.det), onde: arq ? pasta(arq, cwd, casa) : '' }
  const nada = diz => ({ ...v, tipo: 'nada', diz })
  const NAO = 'Arquivo com senha ou chave: não mostro aqui'
  if (!arq) return nada('Está em outro computador da rede: não mostro aqui')
  if (secreto(arq)) return nada(NAO)
  try {
    if (secreto(fs.realpathSync(arq))) return nada(NAO)
    const st = fs.statSync(arq)
    if (st.isDirectory()) return nada('É uma pasta')
    if (!st.isFile()) return nada('Não é um arquivo de texto')
    if (!st.size) return nada('Arquivo vazio')
    if (/\.pdf$/i.test(arq)) return nada('PDF não aparece aqui')
    if (/\.(png|jpe?g|gif|webp|avif|bmp|ico)$/i.test(arq)) return { ...v, tipo: 'img', v: Math.round(st.mtimeMs) }
    if (/\.(html?|svg)$/i.test(arq)) {
      const txt = pagina(arq)
      return txt ? { ...v, tipo: 'html', txt } : nada('Página grande demais para mostrar aqui')
    }
    const k = [id, !!r, arq, st.mtimeMs, st.size].join()
    const tem = lidos.get(k) || texto(arq, st, p, r)
    lidos.delete(k)
    lidos.set(k, tem)
    if (lidos.size > 20) lidos.delete(lidos.keys().next().value)
    return { ...v, ...tem }
  } catch (e) {
    return nada(/^(ENOENT|ENOTDIR)$/.test(e.code) ? 'Este arquivo não existe agora' : 'Não consegui ler este arquivo')
  }
}

module.exports = { pagina, monta, doPasso }
