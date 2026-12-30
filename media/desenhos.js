// Ícones animados das conversas, um por ação. O mesmo desenho vai para as abas (lib/acoes.js) e para a lista de sessões (painel.js).
// Só anima quem trabalha, espera resposta ou terminou sem ser visto: conversa parada não gasta nada.
const MV = (() => {
  const p = (d, extra = '') => `<path class="mv-l" d="${d}" ${extra}/>`
  const bola = (x, y, r, extra = '') => `<circle class="mv-b" cx="${x}" cy="${y}" r="${r}" ${extra}/>`
  const ESTRELA = 'M7 1.6C7.5 5.6 8.9 7 12.9 7.5 8.9 8 7.5 9.4 7 13.4 6.5 9.4 5.1 8 1.1 7.5 5.1 7 6.5 5.6 7 1.6Z'

  // Cada um: [cor, desenho] em 16 x 16.
  const desenhos = {
    parada: ['var(--fraco,#8f9bb0)', '<circle class="mv-l" cx="8" cy="8" r="3.4" style="stroke-width:1.5"/>'],
    pensa: ['#a99bff', `<path class="mv-b mv-estrela" d="${ESTRELA}"/><path class="mv-b mv-brilho" style="fill:#7fd4ff" d="M12.8 10C13 11.7 13.6 12.3 15.3 12.5 13.6 12.7 13 13.3 12.8 15 12.6 13.3 12 12.7 10.3 12.5 12 12.3 12.6 11.7 12.8 10Z"/>`],
    comando: ['#5fd6a2', p('M2.8 4 6.8 8 2.8 12', 'data-m="seta"') + p('M9 12H13.6', 'data-m="cursor"')],
    edita: ['#8fb4ff', p('M2.5 4H13.5', 'pathLength="1" data-m="risca"') + p('M2.5 8H11', 'pathLength="1" data-m="risca" style="animation-delay:-1.75s"') + p('M2.5 12H12.5', 'pathLength="1" data-m="risca" style="animation-delay:-1.5s"')],
    le: ['#62d3e8', `<g class="mv-lupa"><circle class="mv-l" cx="7" cy="7" r="4"/>${p('M10 10 13 13')}</g>`],
    web: ['#5cb3ff', `<circle class="mv-l" cx="8" cy="8" r="6"/>${p('M2.2 8H13.8', 'style="opacity:.55"')}<ellipse class="mv-l mv-globo" cx="8" cy="8" rx="6" ry="6"/>`],
    ajudante: ['#e59be0', `${bola(8, 8, 1.7, 'style="opacity:.6"')}<g class="mv-orbita">${bola(8, 2.4, 1.8)}${bola(12.85, 10.8, 1.8, 'style="opacity:.75"')}${bola(3.15, 10.8, 1.8, 'style="opacity:.5"')}</g>`],
    outra: ['#8fb4ff', '<circle class="mv-l" cx="8" cy="8" r="5.8" style="opacity:.22"/><circle class="mv-l mv-cometa" cx="8" cy="8" r="5.8" pathLength="100"/>'],
    pede: ['var(--alerta,#ffc861)', `<circle class="mv-b mv-onda" cx="8" cy="8" r="4.6"/>${bola(8, 8, 4.8)}<path class="mv-l" d="M8 5.6V8.3M8 10.4V10.45" style="stroke:#162030;stroke-width:1.6"/>`],
    pronta: ['var(--bom,#6fdc9a)', `<circle class="mv-b mv-onda" cx="8" cy="8" r="4.6" style="animation-duration:2.8s"/>${bola(8, 8, 4.8)}<path class="mv-l" d="M5.8 8.2 7.4 9.7 10.3 6.5" style="stroke:#162030;stroke-width:1.5"/>`],
    erro: ['var(--grave,#ff7a85)', `${bola(8, 8, 5.4)}<path class="mv-l" d="M6 6 10 10M10 6 6 10" style="stroke:#162030;stroke-width:1.6"/>`],
  }

  const css = `.mv *{transform-box:view-box;transform-origin:8px 8px}
.mv-l{fill:none;stroke:var(--mv);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.mv-b{fill:var(--mv);stroke:none}
.mv .mv-estrela{transform-origin:7px 7.5px;animation:mv-estrela 1.8s ease-in-out infinite}
.mv .mv-brilho{transform-origin:12.8px 12.5px;animation:mv-brilho 1.8s ease-in-out infinite}
.mv [data-m=seta]{animation:mv-seta 1.2s cubic-bezier(.3,0,.2,1) infinite}
.mv [data-m=cursor]{animation:mv-cursor 1.2s ease-in-out infinite}
.mv [data-m=risca]{stroke-dasharray:1 2;animation:mv-risca 2s cubic-bezier(.4,0,.2,1) infinite}
.mv .mv-lupa{animation:mv-lupa 1.8s ease-in-out infinite}
.mv .mv-globo{animation:mv-globo 1.8s ease-in-out infinite alternate}
.mv .mv-orbita{animation:mv-gira 1.8s cubic-bezier(.5,.15,.5,.85) infinite}
.mv .mv-cometa{animation:mv-gira 1s linear infinite,mv-cometa 1.6s ease-in-out infinite alternate}
.mv .mv-onda{animation:mv-onda 1.6s ease-out infinite}
@keyframes mv-estrela{0%,to{transform:scale(.72);opacity:.75}50%{transform:scale(1.06) rotate(45deg);opacity:1}}
@keyframes mv-brilho{0%,to{transform:scale(1.1)}50%{transform:scale(.2);opacity:.3}}
@keyframes mv-seta{0%,to{transform:none}35%{transform:translateX(1.8px)}}
@keyframes mv-cursor{0%,to{opacity:1}50%{opacity:.1}}
@keyframes mv-risca{0%{stroke-dashoffset:1;opacity:1}45%,75%{stroke-dashoffset:0;opacity:1}to{stroke-dashoffset:0;opacity:0}}
@keyframes mv-lupa{0%,to{transform:none}25%{transform:translate(2px,-.6px)}50%{transform:translate(2px,1.6px)}75%{transform:translate(-.6px,1.4px)}}
@keyframes mv-globo{from{transform:scaleX(.95)}to{transform:scaleX(.08)}}
@keyframes mv-gira{to{transform:rotate(360deg)}}
@keyframes mv-cometa{from{stroke-dasharray:14 86}to{stroke-dasharray:66 34}}
@keyframes mv-onda{0%{transform:scale(1);opacity:.6}80%,to{transform:scale(1.7);opacity:0}}
@media(prefers-reduced-motion:reduce){.mv *{animation:none!important}.mv-onda{display:none}}`

  const svg = (qual, { estilo = '', extra = '' } = {}) => {
    const [cor, d] = desenhos[qual] || desenhos.pensa
    return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">${estilo && `<style>${estilo}</style>`}<g class="mv" style="--mv:${cor}">${d}</g>${extra}</svg>`
  }
  return { desenhos, css, svg }
})()
if (typeof module !== 'undefined') module.exports = MV
