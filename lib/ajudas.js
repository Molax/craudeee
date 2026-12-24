const antigravity = require('./antigravity')

const { CHEIO } = antigravity
const REVISA = 70
const pode = d => !!(d && !d.velha && !d.win && d.plano && d.plano !== 'free')
const livre = (d, teto = CHEIO) => pode(d) && d.pct < teto && !(d.cinco && d.cinco.pct >= teto)

const linha = d => `\`${d.cmd || 'codex'} exec "<task>" -m gpt-6-luna -c model_reasoning_effort=low -s read-only --skip-git-repo-check --ephemeral --ignore-user-config < /dev/null\``
const IMAGEM = '"Create an image: <what, shape, exact words>. Use your image tool once, do not copy the file, reply only with its full path." Copy it to its place, look at it once, small. To change one: "Edit the attached picture: change only <...>", `-i FILE` last. Transparent background: ask.'
const OPINIAO = '- Asked what ChatGPT thinks, only then: the same without `-m` and `-c`, the facts in the task. You decide.'
const REVISAO = `- Review, after writing code that decides who gets in, what is paid, whose data is erased, moved or shown, or what gets installed (not words, colours or layout), once per delivery, with \`run_in_background: true\` (~2 min; go on, leave those files as they are, finish when it answers): Codex's line without \`-m\`, effort \`medium\`, ${process.platform === 'linux' ? '`timeout 400` before it, ' : ''}\`2>/dev/null\` after, task "Real bugs only in <files>: <what changed>. Open them and their callers, confirm each. At most 5 lines, worst first: file:line, when it happens, what breaks. None: NONE. Files would not open: UNREAD. Never open files with passwords or keys." It can be wrong: check each in the code, you decide and fix. Empty or UNREAD = not reviewed. Never where the folder's rules keep its code inside.`
const BUSCA = '- Search in the code across many files ("where is", "who calls", "every place that"), instead of a helper of yours: the review\'s line, `run_in_background: true` (~1 min), task "Search only, change nothing: <question>. At most 12 lines, each file:line and what is there, checked in the file; last line = what you did not find. Never open files with passwords or keys." Open the lines you act on. A name you can grep, one or two files: yourself. Empty = search yourself.'

function texto(google, openai, avisada) {
  const g = antigravity.texto(google)
  if (!livre(openai)) return g
  const revisa = avisada && livre(openai, REVISA)
  const busca = revisa && avisada > 1
  const mais = [OPINIAO, revisa && REVISAO, busca && BUSCA].filter(Boolean).join('\n')
  const com = t => (revisa ? t.replace(', and only that', '').replace('Never for code', 'Never for other code').replace('translations, searches', busca ? 'translations, web searches' : '$&') : t)
  if (!g) return com(`# Brush: Codex (OpenAI, the person's own ChatGPT account)
For what you cannot do yourself, and only that: make or change a picture (post, cover, logo, photo to fix), about 45 s:
${linha(openai)}
- ${IMAGEM}
${mais}
- One request = one call. Never for code, texts, translations, searches, photos to read or PDFs: you do those as fast. It does not hear audio nor watch video: say so.
- Error, empty or no quota: say it in one sentence, do not try again.
`)
  return com(g.replace(/^- Picture .*$/m, `- Picture (post, cover, logo, photo to fix): Codex, their ChatGPT account, about 45 s: ${linha(openai)}, ${IMAGEM} It fails => once by \`agy\`: "Create an image: <...>. Save it as X.png in this folder."\n${mais}`))
}

const quais = txt => (/--model gemini/.test(txt || '') ? 'G' : '') + (/exec "<task>"/.test(txt || '') ? 'O' : '') + (/Real bugs only/.test(txt || '') ? 'R' : '') + (/Search only, change nothing/.test(txt || '') ? 'B' : '')

const chega = letras => [[/G/, 'Gemini (`agy`)'], [/[ORB]/, 'Codex']].filter(([q]) => q.test(letras)).map(([, nome]) => `The person turned ${nome} off: do not call it again here, for anything.`).join('\n')

const parou = ({ pausa = [], trava = {} }, id, d) => pausa.includes(id) || !!(d && d.pct >= (trava[id] || Infinity))

module.exports = { CHEIO, REVISA, chega, parou, pode, livre, quais, texto }
