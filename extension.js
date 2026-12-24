const vscode = require('vscode')
const app = require('./lib/app')

const janela = { vscode, app, pasta: __dirname, inicial: __dirname, context: undefined, view: undefined }

function activate(context) {
  janela.context = context
  janela.app.comeca(janela)
  context.subscriptions.push(
    { dispose: () => janela.app.solta() },
    vscode.window.registerWebviewViewProvider('craude.painel', {
      resolveWebviewView(v) {
        janela.view = v
        v.onDidDispose(() => janela.view === v && (janela.view = undefined))
        janela.app.painel(v)
      },
    }),
  )
}

const deactivate = () => janela.app.para()

module.exports = { activate, deactivate }
