const express = require('express');
const router = express.Router();
const {
  crearConvenio,
  obtenerConvenios,
  obtenerTarifasPorConvenio,
  actualizarTarifa,
} = require('../controllers/conveniosController');
const { verificarToken, verificarPermiso } = require('../middlewares/authMiddleware');
const { auditarMutaciones } = require('../middlewares/auditMiddleware');

router.get('/', verificarToken, verificarPermiso('convenios.ver'), obtenerConvenios);
router.post(
  '/',
  verificarToken,
  verificarPermiso('convenios.editar'),
  auditarMutaciones,
  crearConvenio
);
router.get(
  '/:convenioId/tarifas',
  verificarToken,
  verificarPermiso('convenios.ver'),
  obtenerTarifasPorConvenio
);
router.put(
  '/tarifa',
  verificarToken,
  verificarPermiso('convenios.editar'),
  auditarMutaciones,
  actualizarTarifa
);

module.exports = router;
