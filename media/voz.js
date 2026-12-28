const PEDACO = 180

function semLugar(w) {
  const [, antes, c, fim] = /^([("“'‘]*)(.*?)(?::\d[\d:-]*)?([.,;:!?)"”'’…]*)$/.exec(w)
  if (/^(https?:|www\.)/i.test(c)) return antes + 'link' + fim
  const ps = c.split(/[\\/]+/).filter(Boolean)
  return ps.length && (/^([a-z]:\\|~?\/|\.{1,2}\/)/i.test(c) || (ps.length > 1 && /\.[a-z]\w{0,5}$/i.test(c))) ? antes + ps.at(-1) + fim : w
}

function falado(html) {
  const txt = html.replace(/<figure[\s\S]*?<\/figure>|<div class="tab">[\s\S]*?<\/div>/g, '\n').replace(/<i>•<\/i>/g, '')
    .replace(/<code>([a-z]:\\[^<]*)<\/code>/gi, (_, c) => c.split('\\').pop())
    .replace(/<code>(?!https?:)([^<\s]*[\\/][^<\s]*)<\/code>/g, './$1')
    .replace(/<br>|<hr>|<\/(p|h3|li|blockquote)>/g, '\n').replace(/<\/i>/g, ' ').replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[\p{Extended_Pictographic}\u{fe0f}\u{200d}]/gu, '').replace(/ *(→|⇒|[=-]>) */g, ', ')
  const sai = []
  for (const l of txt.split('\n')) {
    let diz = false
    let r = l.trim().replace(/\S+/g, w => { const n = semLugar(w); diz ||= n === w && /[\p{L}\p{N}]/u.test(w); return n }).replace(/\s+/g, ' ')
    if (!diz) continue
    if (!/[.!?…:;,]["”)]*$/.test(r)) r += '.'
    while (r.length > PEDACO) {
      const p = r.slice(0, PEDACO + 1)
      const [q] = /^.*[.!?…](?= )/.exec(p) || /^.*[,;:](?= )/.exec(p) || /^.*(?= )/.exec(p) || [p.slice(0, PEDACO)]
      sai.push(q)
      r = r.slice(q.length).trim()
    }
    if (r) sai.push(r)
  }
  return sai
}

function encaixa(antes, dito, depois) {
  const d = dito.replace(/\s+/g, ' ').trim()
  const a = antes + (d && /[^\s(“"]$/.test(antes) ? ' ' : '') + d
  return [a + (d && /^[\p{L}\p{N}]/u.test(depois) ? ' ' : '') + depois, a.length]
}

const voz = (() => {
  const t = $('txt'), microfone = $('falar'), chave = $('emvoz')
  const Ouvido = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition
  const doWindows = () => info.fala === 'windows' || (!!info.fala && / CRAUDE$/.test(navigator.userAgent))
  const SOM = chave.innerHTML + '<span>Ouvir</span>', PARE = $('parar').innerHTML + '<span>Parar</span>'
  const POR_MAO = 'Clique na caixa, aperte a tecla Windows + H e fale.'
  const SEM = 'Este navegador não transforma fala em texto agora. ' + (/Windows/.test(navigator.userAgent) ? POR_MAO : 'Veja a internet. Se ela estiver boa, instale o Google Chrome.')
  const NAO_OUVIU = {
    'not-allowed': 'Microfone bloqueado. Libere no menu ⋮ do alto da janela, em “Informações sobre o aplicativo”.', 'audio-capture': 'Não achei um microfone. Ligue um e clique de novo.',
    'no-speech': 'Não ouvi nada. Clique no microfone e fale de novo.', aborted: '',
  }
  const botao = (faz, nome) => ` <button type="button" data-voz="${faz}">${nome}</button>`
  const LIGADA = 'Voz ligada: leio cada resposta nova.' + botao('desliga', 'Desligar')
  const SEM_VOZ = 'Falta uma voz em português neste computador.' + (/Windows/.test(navigator.userAgent) ? ' Para instalar, abra as Configurações do Windows, Hora e idioma, Fala.' : '')
  const ESPERA_MS = 2000
  let melhor
  let falta
  let le = null
  let alvo
  let quer
  let ouve = null
  let recado = ''
  let sabe
  let perdeu = ''
  let papo = false
  let apertou = 0
  const SEGURA_MS = 700
  const mac = () => /Mac/.test(navigator.platform)
  const NO_MAC = 'No Mac quem escuta é o sistema: aperte fn duas vezes e fale.'

  const liga = () => quer ?? !!(gasto && gasto.voz)
  const ouvindo = () => !!(ouve && ouve.vivo)
  function pinta() {
    const da = !!info.fala || mac()
    microfone.hidden = !da
    microfone.disabled = t.disabled
    microfone.setAttribute('aria-pressed', ouvindo())
    microfone.title = ouvindo() ? 'Parar de ouvir (Esc)' : `Falar em vez de escrever (${mac() ? 'Option' : 'Alt'}+M)`
    for (const b of document.querySelectorAll('#teclas [data-fala]')) b.hidden = (b.dataset.fala === 'sim') !== da
    if (mac()) for (const k of document.querySelectorAll('#teclas [data-mac]')) k.textContent = k.dataset.mac
    chave.hidden = !gasto
    chave.setAttribute('aria-pressed', liga())
    chave.title = liga() ? 'Responder em voz: ligado. Clique para desligar' : `Responder em voz: lê a última resposta e cada nova (${mac() ? 'Option' : 'Alt'}+Shift+M${info.fala ? ' já abre o microfone' : ''})`
    document.body.classList.toggle('semvoz', !melhor)
    for (const b of document.querySelectorAll('.ouve')) {
      const on = !!(le && le.i) && le.i.n === Number(b.dataset.ouve)
      if (on === b.classList.contains('on')) continue
      b.classList.toggle('on', on)
      b.innerHTML = on ? PARE : SOM
      b.title = on ? 'Parar de ler (Esc)' : 'Ouvir a resposta'
    }
  }
  const mudou = () => { pinta(); pintaBarra() }

  function acabou(porque) {
    const q = le
    le = null
    clearTimeout(q.rel)
    if (q.solta) q.solta()
    if (porque) recado = porque
    salva({ lendo: false })
    mudou()
  }
  function corta(q) {
    if (!q.u) return
    q.u = null
    speechSynthesis.cancel()
  }
  function cala() {
    if (falta) clearTimeout(falta.rel), falta = undefined
    if (!le) return
    const q = le
    acabou()
    corta(q)
  }
  function segue(q) {
    const u = q.u = new SpeechSynthesisUtterance(q.l[0])
    const meu = () => le === q && q.u === u
    const vigia = (ms, f) => { clearTimeout(q.rel); q.rel = setTimeout(() => meu() && f(), ms) }
    const fim = () => {
      q.l.shift()
      q.nova = false
      if (q.l.length) return segue(q)
      acabou()
      if (papo && liga() && document.hasFocus() && !ouvindo()) dita()
    }
    u.voice = q.v
    u.lang = q.v.lang
    u.onstart = u.onboundary = () => meu() && vigia(5000 + 200 * u.text.length, () => { corta(q); fim() })
    u.onend = () => meu() && fim()
    u.onerror = e => meu() && falhou(q, e.error)
    vigia(ESPERA_MS, () => falhou(q))
    speechSynthesis.resume()
    speechSynthesis.speak(u)
  }
  function falhou(q, erro) {
    if (/^(canceled|interrupted)$/.test(erro)) return acabou('Parei: outra conversa começou a falar.' + botao('ouve', 'Ouvir'))
    if (erro === 'not-allowed') return acabou('O navegador só me deixa falar depois de um clique seu.' + botao('ouve', 'Ouvir'))
    corta(q)
    if (q.nova) return acabou((/^audio/.test(erro) ? 'Não achei por onde sair o som. Veja o alto-falante ou o fone.' : 'A voz do computador não respondeu. Se continuar, feche e abra o programa.') + botao('ouve', 'Tentar de novo'))
    q.nova = true
    if (!q.v.localService) q.v = emPortugues().find(v => v.localService) || q.v
    segue(q)
    mudou()
  }
  function pegaVez(q, jaja) {
    const fala = () => { if (le === q) return new Promise(ok => { q.solta = ok; if (!q.u) segue(q) }) }
    if (jaja) speechSynthesis.cancel(), segue(q)
    if (!navigator.locks) return jaja || fala()
    const pede = o => navigator.locks.request('craude-voz', o, tem => {
      if (tem) return fala()
      if (le !== q) return
      q.fila = true
      mudou()
      return pede({})
    })
    pede(jaja ? { steal: true } : { ifAvailable: true }).catch(e => { if (e.name !== 'AbortError') fala() })
  }
  const partes = i => falado(md(selos(i.txt)[0]))
  const ultima = () => { const b = [...document.querySelectorAll('.ouve')].at(-1); return b && itens.find(x => x.n === Number(b.dataset.ouve)) }
  function leia(i, jaja) {
    const l = i ? partes(i) : []
    cala()
    larga()
    alvo = i
    recado = !l.length && !jaja ? 'Esta resposta é só código ou tabela: não há o que ler em voz alta.' : ''
    if (l.length || jaja) {
      if (melhor) {
        le = { v: melhor, i: l.length ? i : undefined, l: l.length ? l : ['Pronto, vou ler as respostas em voz alta.'] }
        salva({ lendo: true })
        pegaVez(le, jaja)
      } else falta = { i, jaja, rel: setTimeout(() => { vozes(); if (falta) { falta = undefined; recado = SEM_VOZ; mudou() } }, ESPERA_MS) }
    }
    mudou()
  }
  const emPortugues = () => {
    const nota = v => 2 * /natural|online|google/i.test(v.name) + /^pt.BR/i.test(v.lang)
    return speechSynthesis.getVoices().filter(v => /^pt/i.test(v.lang)).sort((a, b) => nota(b) - nota(a))
  }
  function vozes() {
    melhor = emPortugues()[0]
    pinta()
    if (!melhor || !falta) return
    const { i, jaja } = falta, dizia = recado
    leia(i, jaja)
    recado ||= dizia
    mudou()
  }
  speechSynthesis.addEventListener('voiceschanged', vozes)
  addEventListener('pagehide', () => { if (le) corta(le); larga() })

  function larga() {
    if (!ouve) return
    const r = ouve
    ouve = null
    r.abort()
    mudou()
  }
  function dita() {
    if (ouvindo()) {
      ouve.vivo = false
      ouve.stop()
      return mudou()
    }
    if (microfone.hidden || microfone.disabled) return
    larga()
    cala()
    t.focus()
    if (!info.fala) return (recado = NO_MAC), mudou()
    recado = doWindows() ? (apertou ? 'Solte as teclas e fale. O Windows escreve aqui.' : 'Abrindo a escrita por voz do Windows…') : Ouvido ? 'Se o navegador perguntar, permita o microfone.' : SEM
    if (doWindows()) vs.postMessage({ tipo: 'dita' })
    else if (Ouvido) escuta()
    mudou()
  }
  function escuta() {
    const r = ouve = new Ouvido()
    const antes = t.value.slice(0, t.selectionEnd), depois = t.value.slice(t.selectionEnd)
    r.posto = t.value
    r.lang = 'pt-BR'
    r.continuous = r.interimResults = true
    r.onstart = () => { if (ouve === r) { r.vivo = true; recado = ''; mudou() } }
    r.onresult = e => {
      if (ouve !== r) return
      if (t.value !== r.posto) return larga()
      const [v, em] = encaixa(antes, [...e.results].map(x => x[0].transcript).join(' '), depois)
      t.value = r.posto = v
      t.setSelectionRange(em, em)
      t.dispatchEvent(new InputEvent('input', { bubbles: true }))
      if (!depois) t.scrollTop = t.scrollHeight
    }
    r.onerror = e => {
      if (ouve !== r) return
      const dito = recado = NAO_OUVIU[e.error] ?? SEM
      if (e.error === 'not-allowed' && navigator.mediaDevices) navigator.mediaDevices.enumerateDevices().then(l => {
        if (recado !== dito || l.some(d => d.kind === 'audioinput')) return
        recado = NAO_OUVIU['audio-capture']
        mudou()
      })
    }
    r.onend = () => { if (ouve === r) { ouve = null; mudou() } }
    r.start()
  }
  t.addEventListener('input', () => {
    if (ouve && t.value !== ouve.posto) larga()
    if (recado) { recado = ''; mudou() }
  })

  microfone.onclick = () => { apertou = 0; dita() }
  chave.onclick = () => fala()
  function fala(conversa) {
    quer = !liga()
    vs.postMessage({ tipo: 'voz' })
    papo = !!(quer && conversa && Ouvido && !doWindows())
    if (quer && conversa && melhor && !microfone.hidden && !microfone.disabled) dita()
    else if (quer) leia(ultima(), true)
    else cala(), larga()
    recado = quer ? recado || LIGADA : ''
    if (quer === !!gasto.voz) quer = undefined
    mudou()
  }
  $('lista').addEventListener('click', e => {
    const b = e.target.closest('.ouve')
    if (b) b.classList.contains('on') ? cala() : leia(itens.find(x => x.n === Number(b.dataset.ouve)), true)
  })
  $('dica').addEventListener('click', e => {
    const b = e.target.closest('[data-voz]')
    if (!b) return
    if (b.dataset.voz === 'ouve') leia(alvo, true)
    else if (b.dataset.voz === 'desliga' && liga()) chave.click()
    else cala()
    t.focus()
  })
  $('parar').addEventListener('click', cala)
  addEventListener('keydown', e => {
    const esc = e.key === 'Escape' && !menuDe && $('digita').hidden && (le || ouve)
    const m = e.altKey && !e.ctrlKey && !e.metaKey && (e.key.toLowerCase() === 'm' || (e.code === 'KeyM' && !/^[a-z]$/i.test(e.key)))
    if (!esc && (!m || chave.hidden)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!esc) {
      if (e.repeat) return
      apertou = Date.now()
      return e.shiftKey ? fala(true) : dita()
    }
    papo = false
    recado = ''
    cala()
    ouvindo() ? dita() : larga()
  }, true)
  addEventListener('keyup', e => {
    if (!apertou || !/^(m|alt|µ)$/i.test(e.key)) return
    const segurou = Date.now() - apertou > SEGURA_MS
    apertou = 0
    if (segurou && ouvindo()) dita()
  }, true)

  addEventListener('message', ({ data: m }) => {
    if (m.t === 'voz') return dita()
    if (m.t === 'dita') { recado = m.ok ? '' : 'Não consegui abrir. ' + POR_MAO; return mudou() }
    if (!['tudo', 'mais', 'gasto'].includes(m.t)) return
    if (m.t === 'tudo') {
      const acha = a => a && itens.find(x => x.k === 'fala' && x.t === a.t && x.txt === a.txt)
      alvo = acha(alvo)
      if (m.outra) cala(), quer = perdeu = undefined
      else if (le && le.i && !(le.i = acha(le.i))) cala()
    }
    if (m.t === 'gasto' && quer === !!gasto.voz) quer = undefined
    pinta()
    const i = ultima(), primeira = m.t !== 'gasto' && (!sabe || m.outra)
    const nova = i && !primeira && sabe && (m.t === 'tudo' ? (i.t || 0) > (sabe.t || 0) : i.n > sabe.n)
    if (m.t === 'gasto') {
      if (perdeu && (guarda.lendo || liga())) alvo = i, recado = perdeu + botao('ouve', 'Ouvir'), salva({ lendo: false }), mudou()
      perdeu = ''
    } else if (primeira) {
      if (!m.outra && i && (guarda.lendo || (info.visto !== undefined && i.n > info.visto && !m.volta))) perdeu = m.volta ? 'Parei de ler porque o CRAUDE se atualizou.' : 'Eu paro de ler quando esta aba sai da tela.'
    } else if (nova && liga()) {
      if (ouve) ouve.perdeu = true, mudou()
      else leia(i)
    }
    if (m.t === 'tudo' || primeira || nova) sabe = i || { n: -1, t: 0 }
  })
  vozes()

  return {
    mandou() { recado = ''; larga(); cala() },
    botao: i => `<button type="button" class="ouve" data-ouve="${i.n}" title="Ouvir a resposta"${partes(i).length ? '' : ' hidden'}>${SOM}</button>`,
    diz() {
      const para = botao('para', 'Parar') + (liga() ? botao('desliga', 'Desligar a voz') : '')
      if (falta) return 'Procurando uma voz em português…' + para
      if (le) return (le.fila && !le.u ? 'Outra conversa está falando. Esta é a próxima.' : le.nova ? 'A voz não começou. Tentando de novo…' : 'Lendo em voz alta.') + para
      return recado || (!ouvindo() ? '' : ouve.perdeu ? 'Ouvindo você, por isso não li a resposta nova. Para parar, clique no microfone.' : 'Ouvindo você. Para parar, clique no microfone.')
    },
  }
})()
