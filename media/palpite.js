/* ---------- the likely next message (lib/palpite.js asks for it): grey in the empty box, Tab writes it ---------- */
{
  let palpite = ''
  const t = $('txt'), antes = globalThis.convite
  const cabe = () => palpite && info.status === 'idle' && !(info.fila || []).length && !info.pede && !planoNaTela()
  globalThis.convite = () => {
    antes()
    if (cabe()) t.placeholder = palpite + '   (Tab)'
    t.classList.toggle('palpite', !!cabe())
  }
  addEventListener('message', ({ data: m }) => {
    if (m.t === 'palpite') palpite = m.txt
    if (['palpite', 'mais', 'tudo'].includes(m.t)) convite()
  })
  addEventListener('resize', () => convite())
  t.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented || t.value || !cabe()) return
    e.preventDefault()
    t.setRangeText(palpite, 0, 0, 'end')
    t.oninput()
  })
  $('form').addEventListener('submit', () => { palpite = ''; convite() })
}
