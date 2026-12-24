const detalhe = (() => {
  const span = (c, t) => (t ? (c ? `<i class="${c}">${esc(t)}</i>` : esc(t)) : '')
  function comando(txt) {
    let sai = '', solto = '', novo = true, fundo = 0, i = 0
    const palavra = () => {
      if (!solto) return
      const v = /^\w+=/.exec(solto)
      sai += v && novo ? span('v', v[0]) + esc(solto.slice(v[0].length)) : novo ? span('c', solto) : /^-/.test(solto) ? span('o', solto) : esc(solto)
      if (!v && !/^(do|then|else|if|while|until|!|time|sudo|\{)$/.test(solto)) novo = false
      solto = ''
    }
    while (i < txt.length) {
      const c = txt[i]
      const doc = c === '<' && !fundo && /^<<-?\s*(["']?)(\w+)\1/.exec(txt.slice(i, i + 60))
      if (c === '{' && /\$$/.test(solto)) { const f = txt.indexOf('}', i) + 1 || txt.length; solto += txt.slice(i, f); i = f; continue }
      if (c === '\\') { solto += txt.slice(i, i + 2); i += 2; continue }
      if (c === '"' || c === "'" || c === '`') {
        let f = i + 1
        while (f < txt.length && txt[f] !== c) f += txt[f] === '\\' && c !== "'" ? 2 : 1
        palavra(); sai += span('t', txt.slice(i, f + 1)); novo = false; i = f + 1
      } else if (doc) {
        const fim = new RegExp(`\\n\\s*${doc[2]}[ \\t]*(?=\\n|$)`).exec(txt.slice(i)), a = txt.indexOf('\n', i)
        palavra()
        if (!fim || a < 0) { sai += esc(txt.slice(i)); i = txt.length; break }
        sai += comando(txt.slice(i + doc[0].length, a)).replace(/^/, span('o', doc[0])) + span('t', txt.slice(a, i + fim.index + fim[0].length))
        i += fim.index + fim[0].length; novo = true
      } else if (c === '#' && !solto && /(^|\s)$/.test(txt.slice(0, i))) {
        const f = (txt.indexOf('\n', i) + 1 || txt.length + 1) - 1
        sai += span('o', txt.slice(i, f)); i = f
      } else if (c === '(' || c === ')') { palavra(); fundo = Math.max(0, fundo + (c === '(' ? 1 : -1)); sai += c; novo = c === '('; i++ }
      else if (c === '\n') { palavra(); sai += c; novo = true; i++ }
      else if (/\s/.test(c)) { palavra(); sai += c; i++ }
      else if (/[;|&]/.test(c) && !(c === '&' && (/[<>]$/.test(solto) || txt[i + 1] === '>'))) {
        const op = /^(;;|&&|\|\||\|&|[;|&])/.exec(txt.slice(i))[0]
        palavra(); i += op.length
        sai = sai.replace(/ +$/, op === ';' ? '' : ' ') + span('o', op)
        const resto = /^[ \t]*/.exec(txt.slice(i))[0].length
        const cola = op === '|' && !/\s/.test(txt[i - 2] || '') && !resto
        if (!fundo && !cola && op !== '&' && op !== ';;' && txt[i + resto] !== '\n' && i + resto < txt.length) { sai += '\n' + (op === ';' || op === '&&' ? '' : '  '); i += resto }
        novo = true
      } else { solto += c; i++ }
    }
    palavra()
    return sai
  }
  function semPasta(txt) {
    const m = /^\s*cd\s+("[^"]+"|'[^']+'|[^\s;&|]+)\s*(?:&&|;|\n)\s*(?=\S)/.exec(txt)
    return m ? { onde: m[1].replace(/^["']|["']$/g, ''), txt: txt.slice(m[0].length) } : { onde: '', txt }
  }
  const saida = t => {
    const s = t.replace(/\u001b\[[\d;?]*[A-Za-z]/g, '').replace(/^\s*\n|\s+$/g, '')
    if (/^\s*[[{]/.test(s) && s.length < 4000) try { return JSON.stringify(JSON.parse(s), null, 2) } catch {}
    return s
  }
  const RUIM = /^\s*(not ok|✗|✖|×)|[a-z]Error\b|\b(error|erro|errors|erros|fail(ed|ure|ures)?|falh(a|ou|as|aram)|exception|traceback|denied|fatal|not found|cannot|refused)\b/i, NADA = /\b(0|no|sem|nenhum|zero)\s+(errors?|erros?|fail(ed|ures?)|falhas?)\b/i
  const cores = t => t.split('\n').map(l => (l.length > 600 ? esc(l) : RUIM.test(l) && !NADA.test(l) ? `<b class="ruim">${esc(l)}</b>` : /\b(warn(ing)?s?|aviso|deprecated)\b/i.test(l) ? `<b class="olhe">${esc(l)}</b>` : esc(l).replace(/^(\s*)(ok|pass(?:ed)?|✓|✔)(?=\s|$)/i, '$1<b class="foi1">$2</b>'))).join('\n')
  function pesquisa(t) {
    const vistos = new Set(), paginas = []
    const resto = t.replace(/^Web search results for query:[^\n]*\n+/, '').replace(/Links:\s*\[[\s\S]*?(\}\]|$)/g, l => {
      for (const m of l.matchAll(/\{"title":"((?:[^"\\]|\\.)*)","url":"(https?:[^"\\]*)"/g)) {
        if (vistos.has(m[2])) continue
        vistos.add(m[2])
        const site = m[2].replace(/^https?:\/\/(www\.)?/, '').split('/')[0], nome = m[1].replace(/\\(.)/g, '$1').replace(/[[\]]/g, '')
        paginas.push(`- [${nome === site ? m[2].replace(/^https?:\/\/(www\.)?/, '').slice(0, 70) : nome}](${m[2]})${nome === site ? '' : ` ${site}`}`)
      }
      return ''
    }).replace(/\n*REMINDER:[\s\S]*$/, '').trim()
    return { paginas, resto }
  }
  const bloco = (nome, html, cls = '') => (html ? `<section class="${cls}"><h6>${nome}</h6>${html}</section>` : '')

  function passo(p) {
    const r = resultados.get(p.id)
    const ruim = r && r.erro && (r.jeito || 'erro') === 'erro'
    const nome = p.diz ? p.diz[r || p.diz.length < 2 ? 0 : 1] : p.nome
    const cmd = p.grupo === 'comando' && semPasta(String(p.det || ''))
    const fala1 = p.grupo === 'ajudante' || p.grupo === 'pesquisa'
    const texto = r && r.saida ? saida(r.saida) : ''
    const pediu = cmd ? bloco('Comando', `<pre class="cmd">${comando(cmd.txt)}</pre>`)
      : p.grupo === 'busca' ? bloco('Procurou', `<pre>${esc(p.nome || p.det)}</pre>`)
        : p.det ? bloco(p.grupo === 'ajudante' ? 'O pedido' : p.grupo === 'pesquisa' ? 'Pesquisa' : 'O que pediu', fala1 ? `<div class="ler">${md(p.det)}</div>` : `<pre>${esc(p.det)}</pre>`) : ''
    const achou = p.grupo === 'pesquisa' && texto && !ruim && pesquisa(texto)
    const veio = achou && achou.paginas.length ? bloco('O que leu', achou.resto && `<div class="ler">${md(achou.resto)}</div>`, 'res') + bloco(plural(achou.paginas.length, 'página achada', 'páginas achadas'), `<div class="ler sites">${md(achou.paginas.join('\n'))}</div>`)
      : texto ? bloco(ruim ? 'O erro' : 'Resposta', fala1 && !ruim ? `<div class="ler">${md(texto)}</div>` : `<pre>${cores(texto)}</pre>`, 'res' + (ruim ? ' grave' : ''))
      : r ? (cmd ? '<section class="res"><p>Terminou sem escrever nada</p></section>' : '') : /^(busy|waiting)$/.test(info.status) ? '<section class="res"><p>Ainda rodando. A resposta aparece quando ele terminar</p></section>' : ''
    if (!pediu && !veio) return
    return { nome, onde: cmd ? cmd.onde : p.grupo === 'busca' && p.nome ? p.det : '', dentro: pediu + veio, tempo: r && r.t && p.t && r.t - p.t >= 1000 ? r.t - p.t : 0, t: p.t }
  }
  const varios = ps => ({ nome: plural(ps.length, 'passo', 'passos'), onde: '', tempo: 0, t: ps[0].t, dentro: `<section><ul>${ps.map(p => `<li><b>${esc(p.grupo === 'ajudante' ? p.nome : p.nome.split(/[\\/]/).pop())}</b>${p.grupo === 'ajudante' ? '' : `<span>${esc(p.det || '')}</span>`}</li>`).join('')}</ul></section>` })
  const pensou = l => l.map(x => `<section><time>${obra.hora(x.t)}</time><div class="ler">${md(x.txt)}</div></section>`).join('')

  return { comando, cores, passo, pensou, semPasta, varios }
})()
