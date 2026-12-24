;(() => {
  const PARTE = String.raw`(?:[^\s"'\u0060“”‘’«»…—<>|*?=,;:!&#(){}\[\]]|\([^\s()\/\\]*\)(?=[\/\\])|\[[^\s\[\]\/\\]*\](?=[\/\\.]))`
  const ONDE = String.raw`(?::(\d+)(?::(\d+)|[-–](\d+))?|\((\d+)(?:, ?(\d+))?\)|#L(\d+)(?:-L?(\d+))?)?(?=(?:", line (\d+))?)`
  const PEDACO = new RegExp(String.raw`((?:(?<![A-Za-z0-9])[A-Za-z]:(?=[\\/]))?${PARTE}+)${ONDE}`, 'g')
  const INTEIRO = new RegExp(String.raw`^(.+?)${ONDE}$`)
  const SOLTO = /^(Makefile|Dockerfile|LICENSE|Gemfile|Procfile|Rakefile|Jenkinsfile)$/

  const parece = (p, linha, codigo) => p.length < 300 && /\p{L}/u.test(p) && !/^[\\/]{2}|^\/[^\/\\.]*$/.test(p)
    && (/[\\/]/.test(p) || /\.(?=\w*[A-Za-z])\w{1,10}$/.test(p) || (SOLTO.test(p) && (codigo || !!linha)))
  const achado = (m, i, f, ref) => ({ i, f, ref, linha: +(m[2] || m[5] || m[7] || m[9] || 0), col: +(m[3] || m[6] || 0), ate: +(m[4] || m[8] || 0) })

  function acha(texto, codigo) {
    const saem = []
    if (!codigo && !/[\\/.:]/.test(texto)) return saem
    const t = texto.includes('://') ? texto.replace(/\b[a-z][\w+.-]+:\/\/\S+/gi, u => ' '.repeat(u.length)) : texto
    const todo = codigo && t.includes(' ') && /[\\/]/.test(t) && t.match(INTEIRO)
    if (todo && parece(todo[1], todo[2], codigo)) saem.push({ ...achado(todo, 0, t.length, todo[1]), inteiro: true })
    for (const m of t.matchAll(PEDACO)) {
      const ref = m[1].replace(/\.+$/, '')
      if (!/[\\/.]/.test(ref) && !SOLTO.test(ref)) continue
      const a = achado(m, m.index, m.index + (ref === m[1] ? m[0].length : ref.length), ref)
      if (parece(ref, a.linha, codigo)) saem.push(a)
    }
    return saem
  }

  if (typeof module !== 'undefined') module.exports = { acha }
  if (typeof document === 'undefined') return

  const CAIXAS = '.ler, .nota, .passo pre:not(.dif)'
  const NAO = 'a, button, summary, label, figure'
  const sabido = new Map()
  const pedidas = new Set()
  const espera = new Map()
  let pedir = []

  function veste(n, achados) {
    const vale = achados.filter(a => sabido.get(a.ref))
    const usa = vale.some(a => a.inteiro) ? vale.filter(a => a.inteiro) : vale
    for (const a of usa.reverse()) {
      const meio = n.splitText(a.i)
      meio.splitText(a.f - a.i)
      const el = document.createElement('a')
      el.href = '#'
      el.className = 'arqv'
      el.dataset.vai = a.ref
      for (const c of ['linha', 'col', 'ate']) if (a[c]) el.dataset[c] = a[c]
      meio.replaceWith(el)
      el.append(meio)
    }
  }
  function resolve(caixa, textos) {
    const falta = textos.filter(([n, achados]) => {
      let abertos = 0
      for (const { ref } of achados) {
        if (sabido.has(ref)) continue
        abertos++
        if (!pedidas.has(ref)) pedidas.add(ref), pedir.push(ref)
      }
      if (!abertos) veste(n, achados)
      return abertos
    })
    if (falta.length) espera.set(caixa, falta)
  }
  function pinta(caixa) {
    const textos = []
    const w = document.createTreeWalker(caixa, NodeFilter.SHOW_TEXT)
    for (let n; (n = w.nextNode());) {
      const achados = acha(n.data, n.parentElement.tagName === 'CODE')
      if (achados.length && !n.parentElement.closest(NAO)) textos.push([n, achados])
    }
    resolve(caixa, textos)
  }
  const pergunta = () => pedir.length && vs.postMessage({ tipo: 'abre', link: 'existe', refs: pedir.splice(0) })
  new MutationObserver(ms => {
    const caixas = new Set()
    for (const m of ms) for (const x of m.addedNodes) if (x.nodeType === 1) for (const c of [x, ...x.querySelectorAll(CAIXAS)]) if (c.matches(CAIXAS)) caixas.add(c)
    for (const c of caixas) if (c.isConnected) pinta(c)
    pergunta()
  }).observe(document.getElementById('lista'), { childList: true, subtree: true })

  addEventListener('message', ({ data: m }) => {
    if (m.t === 'tudo' || (m.t === 'mais' && (m.itens || []).length)) for (const [r, tem] of sabido) if (!tem) sabido.delete(r)
    if (m.t !== 'links') return
    for (const r of m.refs) sabido.set(r, false), pedidas.delete(r)
    for (const r of m.tem) sabido.set(r, true)
    const antes = [...espera]
    espera.clear()
    for (const [c, textos] of antes) if (c.isConnected) resolve(c, textos)
    pergunta()
  })
  document.addEventListener('click', e => {
    const a = e.target.closest('a.arqv')
    if (!a) return
    e.preventDefault()
    vs.postMessage({ tipo: 'abre', link: 'vai', ...a.dataset })
  })
})()
