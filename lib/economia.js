const fs = require('fs'), path = require('path')

const CURTO_TXT = `# How to write to the person
Say only what they need to know, in light everyday words and in their language.
- First the answer or the result, in one or two short sentences. Usually that is the whole message.
- Add something only when it changes what they do next: a decision, a risk, a step that is theirs, something that failed or was not checked.
- In the last message leave out how you found it, what you tried, technical names, recaps and offers of next steps, unless they ask.
- Asked for details, a list, a comparison or a document: give it whole.
- A request that took work ends with one more line, by itself: "pode fechar: sim" when all of it is done and nothing runs or waits for them, else "pode fechar: não — " and what is missing, in a few words. It is drawn as a notice. Not after a simple answer or a question.
- While you work: one short sentence before each new stretch, what you are going to do and why, and one when you find or decide something they would care about: what it is and what it means for them. Not one per step. It is the title of the steps they see, and all they can follow while you think.
The person also sees the short description you give each command and helper: write it in their language, saying what it is for.
This is about messages to the person, not about how carefully you work or what you write in files.
`

const TRABALHO_TXT = `# How to work
- Find the place with a search, then read only that part. A short file: whole, once. Do not read again what is already in this conversation.
- A long file: search it, then read the lines around what you found. A folder: list one level, never node_modules, build output or .git.
- Edit only the part that changes, never write a whole existing file again; several changes to one file go in one step.
- A helper (subagent) is for what you will not need to read again yourself: a long test run, a build, a big log, a search over many files, a round of pictures. Ask it for the verdict and what failed, in up to 10 lines, long findings in a file. A change in one or two files: do it here, a helper starts from zero.
- What the person picked for this conversation (model, effort, Ultracode) is for it alone, not for its helpers. In each call, and in each agent of a workflow script: model sonnet when it only searches, runs, copies or changes by rule; no model when it has to decide or find a hidden fault. The normal effort is already set: name one only to go lower (low for a step by rule), never xhigh or max.
- A picture costs like a long text: take one only when the look matters, of the part that matters, and look once per change.
- Searches and reads that do not depend on each other go together, in one step.
- A command that prints a lot: keep only the lines that decide (tail, grep). When its output was saved to a file, search that file instead of printing it.
- Do what was asked and nothing around it. A simple request needs no tour of the project.
- Test by what a mistake would cost. Money, login, other people's data, calculations or a bug fix: write the test first and see it fail. A text or a screen: one quick look. Run the tests of the part you changed; the whole set only before publishing.
- Say it is done only after you saw it work, and say what you did not check.
`

const TETOS = [
  ['bashOutputMaxChars', 8000, 30000],
  ['CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS', 8000, 25000],
  ['MAX_MCP_OUTPUT_TOKENS', 8000, 25000],
]

const RARAS = ['ScheduleWakeup', 'ReportFindings', 'ListAgents']
const ATALHOS = ['artifact-capabilities', 'artifact-design', 'artifact-diagramming', 'claude-api', 'code-review', 'dataviz', 'eval-builder', 'fewer-permission-prompts', 'keybindings-help', 'loop', 'plugin-authoring', 'run', 'schedule', 'security-review', 'simplify', 'update-config', 'workflow-authoring']
const LEVE_TXT = `- Left out here so that every step costs less: Artifact (a page published on claude.ai), Workflow, /loop. Only when a request cannot be done without one: say so in one sentence and ask the person to send "ferramentas completas"; they come back at once.
`
const pedeTudo = txt => /^\s*\/(loop|deep-research|workflows|list-agents|artifacts)\b|\bultracode\b|\bferramentas completas\b/i.test(txt || '')

function tetos(cfg, env = process.env, leve = false) {
  let s = {}
  try {
    s = JSON.parse(fs.readFileSync(path.join(cfg, 'settings.json'), 'utf8')) || {}
  } catch {}
  const boa = (v, padrao) => Number(v) > 0 && Number(v) <= padrao
  const dela = n => (s.env || {})[n] || env[n]
  const r = { env: {}, promptSuggestionEnabled: false, awaySummaryEnabled: false, permissions: { deny: ['Agent(fork)'] } }
  for (const [n, nosso, padrao] of TETOS) {
    if (n === 'bashOutputMaxChars') { if (!boa(s[n] || dela('BASH_MAX_OUTPUT_LENGTH'), padrao)) r[n] = nosso } else if (!boa(dela(n), padrao)) r.env[n] = String(nosso)
  }
  if (leve) {
    const usa = ((s.permissions || {}).allow || []).map(x => String(x).split('(')[0]), sua = n => (s.skillOverrides || {})[n] || fs.existsSync(path.join(cfg, 'skills', n))
    r.permissions.deny.push(...RARAS.filter(n => !usa.includes(n)))
    if (s.disableArtifact === undefined && s.enableArtifact === undefined && !usa.includes('Artifact')) Object.assign(r, { enableArtifact: false, disableArtifact: true })
    if (s.disableWorkflows === undefined && !s.enableWorkflows && !s.ultracode && !usa.includes('Workflow')) r.disableWorkflows = true
    r.skillOverrides = Object.fromEntries(ATALHOS.filter(n => !sua(n)).map(n => [n, 'name-only']))
  }
  return r
}

function ajudantes(modelo, padrao, env = process.env) {
  const r = { CLAUDE_CODE_DISABLE_AGENT_PROGRESS_SUMMARIES: '1', CLAUDE_CODE_SUBAGENT_EFFORT: ['low', 'medium'].includes(padrao) ? padrao : 'high', ...(/fable|^best$/.test(modelo) ? { CLAUDE_CODE_SUBAGENT_MODEL: 'opus' } : {}) }
  return Object.fromEntries(Object.entries(r).filter(([n]) => !env[n]))
}

module.exports = { CURTO_TXT, LEVE_TXT, TETOS, TRABALHO_TXT, ajudantes, pedeTudo, tetos }
