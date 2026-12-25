const cp = require('child_process')
const fs = require('fs')
const path = require('path')
const { json } = require('./contas')
const { interop } = require('./vizinho')

const GUARDA_MB = 2048
const FALTA = 0.15
const OLHA_S = 300
const RENDE_MB = 512
const DESCANSA_S = 3600
const DIA_S = 86400
const SOLTA = 'echo 1 > /proc/sys/vm/drop_caches || exit 1; O=/sys/module/page_reporting/parameters/page_reporting_order; V=$(cat $O 2>/dev/null); [ -z "$V" ] || echo 1 > $O; sleep 45; [ -z "$V" ] || echo $V > $O; true'

const S32 = '/mnt/c/Windows/System32/'
const roda = (exe, args, timeout = 30000) => new Promise(ok => cp.execFile(S32 + exe, args, { timeout, windowsHide: true, encoding: 'utf8', cwd: '/' }, (e, txt) => ok(e ? undefined : txt)))
const solto = txt => { const v = n => Number((new RegExp('^' + n + ':\\s+(\\d+)', 'm').exec(txt) || [])[1]) || 0; return Math.max(0, v('Active\\(file\\)') + v('Inactive\\(file\\)') - v('Mapped')) / 1024 }
const sistema = {
  tem: () => process.platform === 'linux' && interop() && fs.existsSync(S32 + 'wsl.exe'),
  guardado: () => solto(fs.readFileSync('/proc/meminfo', 'utf8')),
  async windows() {
    const m = /(\d+) (\d+)/.exec((await roda('WindowsPowerShell/v1.0/powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$o=Get-CimInstance Win32_OperatingSystem; \"$($o.FreePhysicalMemory) $($o.TotalVisibleMemorySize)\""])) || '')
    return m && { livre: m[1] / 1024, total: m[2] / 1024 }
  },
  solta: async () => (await roda('wsl.exe', ['-u', 'root', '-e', 'sh', '-c', SOLTA], 90000)) !== undefined,
}

let indo = false
async function passo(dir, quer, pergunta, so = sistema, agora = Date.now() / 1000) {
  if (indo || quer === 'never' || !so.tem()) return
  const guardado = so.guardado()
  if (guardado < GUARDA_MB) return
  const arq = path.join(dir, 'memoria.json'), d = json(arq) || {}, passou = agora - (d.olhou || 0)
  const q = quer === 'always' ? quer : d.quer
  if (q === 'never' || (passou >= 0 && passou < (d.espera || OLHA_S))) return
  const grava = o => (fs.mkdirSync(dir, { recursive: true }), fs.writeFileSync(arq + '.tmp', JSON.stringify({ ...json(arq), ...o })), fs.renameSync(arq + '.tmp', arq))
  grava({ olhou: agora, espera: OLHA_S })
  indo = true
  try {
    let antes = await so.windows()
    if (!antes || antes.livre >= antes.total * FALTA) return
    if (q !== 'always') {
      if (agora - (d.pediu || 0) < DIA_S) return
      grava({ pediu: agora })
      indo = false
      const r = await pergunta(guardado, antes.livre)
      if (r === 'always' || r === 'never') grava({ quer: r })
      if (r !== 'always' && r !== 'once') return
      indo = true
      antes = (await so.windows()) || antes
    }
    if (!(await so.solta())) return void grava({ espera: DESCANSA_S })
    const depois = await so.windows(), rendeu = depois ? depois.livre - antes.livre : 0
    if (rendeu < RENDE_MB) grava({ espera: DESCANSA_S })
    return rendeu
  } finally {
    indo = false
  }
}

module.exports = { passo, sistema, solto }
