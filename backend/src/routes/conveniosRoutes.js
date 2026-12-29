const express = require('express');
const router = express.Router();
const {
  crearConvenio,
  obtenerConvenios,
  obtenerTarifasPorConvenio,
  actualizarTarifa,
} = require('../controllers/conveniosController');
const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');
const { auditarMutaciones } = require('../middlewares/auditMiddleware');
const { ROLES } = require('../security/roles');

const adminOFinanzas = verificarRol([ROLES.ADMINISTRADOR, ROLES.FINANZAS]);

router.get('/', verificarToken, obtenerConvenios);
router.post('/', verificarToken, adminOFinanzas, auditarMutaciones, crearConvenio);
router.get('/:convenioId/tarifas', verificarToken, obtenerTarifasPorConvenio);
router.put('/tarifa', verificarToken, adminOFinanzas, auditarMutaciones, actualizarTarifa);

module.exports = router;
