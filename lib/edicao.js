const fs = require('fs')
const path = require('path')

const CASA = path.join(__dirname, '..', 'casa')

const edicao = {
  completa: false,
  instalado: () => (edicao.completa ? require('../casa/instalado') : undefined),
  corpo: () => (edicao.completa ? `<body data-completa='${fs.readFileSync(path.join(CASA, 'marcas.json'), 'utf8').replace(/'/g, '&#39;')}'>` : '<body>'),
  editor: vscode => ((vscode.env || {}).appName || 'VS Code').replace('Visual Studio Code', 'VS Code'),
}

module.exports = edicao
