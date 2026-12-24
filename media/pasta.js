let usadas = null
let folhaPasta = ''
const PASTA = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 12V4.2c0-.4.3-.7.7-.7h3.4l1.6 1.8h5.6c.4 0 .7.3.7.7v6c0 .4-.3.7-.7.7H2.7c-.4 0-.7-.3-.7-.7z"/></svg>'

function menuPasta() {
  const l = !usadas ? '<p>Buscando as pastas…</p>' : usadas.erro ? '<p>Não deu para ler as pastas usadas.</p>' : usadas.lista.map(p => item(`data-vai="pasta" data-cwd="${esc(p.cwd)}" title="${esc(p.cwd)}"`, p.nome, p.onde, p.cwd === info.cwd ? 'aqui' : p.lado, p.cwd === info.cwd)).join('')
  return (folhaPasta = `<h2>${info.vazia ? 'Pasta desta conversa' : 'Abre uma conversa nova na pasta escolhida'}</h2>${l}<hr>${item('data-vai="pasta"', 'Escolher outra pasta…')}<p>As próximas conversas também nascem nela.</p>`)
}

addEventListener('message', ({ data: m }) => {
  if (m.t === 'pastas') usadas = m
  else if (!m.info) return
  const b = $('pasta'), h = `${PASTA}<span>${esc(info.pasta || '')}</span>${SETA}`
  b.hidden = !info.pasta || info.status === 'fora'
  if (b.dataset.tem !== h) b.innerHTML = b.dataset.tem = h
  b.setAttribute('aria-label', `Pasta ${info.pasta}. Trocar`)
  const r = info.repo
  b.title = r ? r.dica + (r.t ? ` (conferido ${hora(r.t / 1000)})` : '') : ''
  cabe()
  if (!menuDe || menuDe.id !== 'pasta' || folhaPasta === menuPasta()) return
  const folha = $('menutopo'), foco = folha.contains(document.activeElement)
  folha.innerHTML = folhaPasta
  if (foco) (folha.querySelector('[aria-checked="true"]') || folha.querySelector('button')).focus()
})

