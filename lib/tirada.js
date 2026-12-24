const path = require('path')
const { instalado } = require('./edicao')
const { outras } = require('./troca')

if (require.main === module && instalado() && !outras(path.join(__dirname, '..')).length) instalado().tira()
