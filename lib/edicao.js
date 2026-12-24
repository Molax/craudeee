const fs = require('fs')
const path = require('path')

const CASA = path.join(__dirname, '..', 'casa')

const edicao = {
  completa: fs.existsSync(path.join(CASA, 'instalado.js')),
  instalado: () => (edicao.completa ? require('../casa/instalado') : undefined),
  corpo: () => (edicao.completa ? `<body data-completa='${fs.readFileSync(path.join(CASA, 'marcas.json'), 'utf8').replace(/'/g, '&#39;')}'>` : '<body>'),
}

module.exports = edicao
