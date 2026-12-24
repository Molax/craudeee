const fs = require('fs')
const path = require('path')

const CASA = path.join(__dirname, '..', 'casa')
const MARCAS = path.join(CASA, 'marcas.json')

function le() {
  let marca
  try {
    marca = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).edicao
  } catch {}
  if (marca === undefined && fs.existsSync(MARCAS)) return 'completa'
  return ['completa', 'app'].includes(marca) ? marca : 'loja'
}
const qual = le()

const edicao = {
  qual,
  completa: qual === 'completa',
  instalado: () => (qual === 'loja' ? undefined : require('../casa/instalado')),
  corpo: () => (edicao.completa ? `<body data-completa='${fs.readFileSync(MARCAS, 'utf8').replace(/'/g, '&#39;')}'>` : '<body>'),
  editor: vscode => ((vscode.env || {}).appName || 'VS Code').replace('Visual Studio Code', 'VS Code'),
}

module.exports = edicao
