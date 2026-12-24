const vscode = require('vscode')
const fs = require('fs')
const os = require('os')
const path = require('path')

const FORA = /\.(png|jpe?g|gif|webp|svg|pdf|html?|xlsx?|docx?|pptx?|mp4|webm|mp3|wav|zip)$/i

function alvo(ref, cwd) {
  if (/^[\\/]{2}/.test(ref)) return ''
  const r = ref.replace(/^~(?=[\\/])/, os.homedir())
  if (process.platform === 'win32') return path.resolve(cwd, r)
  const win = r.match(/^([A-Za-z]):[\\/](.*)$/)
  return path.resolve(cwd, (win ? `/mnt/${win[1].toLowerCase()}/${win[2]}` : r).replace(/\\/g, '/'))
}
const olha = arq => (arq ? fs.promises.stat(arq).catch(() => null) : null)

async function existem(refs, cwd) {
  const tem = await Promise.all(refs.map(async r => (await olha(alvo(r, cwd))) && r))
  return tem.filter(Boolean)
}

async function abre({ vai, linha, col, ate }, cwd, fora) {
  const arq = alvo(vai, cwd)
  const st = await olha(arq)
  if (!st) return void vscode.window.showWarningMessage('CRAUDE: isso não está mais no disco: ' + vai)
  const uri = vscode.Uri.file(arq)
  if (st.isDirectory()) {
    if (/\.app$/i.test(arq)) return vscode.commands.executeCommand('revealFileInOS', uri)
    return vscode.workspace.getWorkspaceFolder(uri) ? vscode.commands.executeCommand('revealInExplorer', uri) : fora(arq)
  }
  const n = +linha || 0
  if (!n && FORA.test(arq)) return fora(arq)
  const l = n - 1
  const c = Math.max(0, (+col || 0) - 1)
  const selection = n ? (+ate >= n ? new vscode.Range(l, 0, +ate, 0) : new vscode.Range(l, c, l, c)) : undefined
  await vscode.commands.executeCommand('vscode.open', uri, { viewColumn: vscode.ViewColumn.Beside, ...(selection && { selection }) })
}

module.exports = { existem, abre }
