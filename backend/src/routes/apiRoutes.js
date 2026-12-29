const express = require('express');
const router = express.Router();

const { verificarToken, verificarRol } = require('../middlewares/authMiddleware');
const { auditarMutaciones } = require('../middlewares/auditMiddleware');
const { ROLES } = require('../security/roles');

const {
  createSede,
  getSedes,
  updateSede,
  getCostosAdicionalesSede,
  createCostoAdicionalSede,
  updateCostoAdicionalSede,
  deleteCostoAdicionalSede,
} = require('../controllers/sedesController');
const {
  createPersonal,
  getPersonal,
  updatePersonal,
} = require('../controllers/personalController');
const { evaluarSede } = require('../controllers/evaluadorController');
const { simularEscenario } = require('../controllers/simuladorController');
const {
  guardarSimulacion,
  listarSimulaciones,
  obtenerSimulacion,
} = require('../controllers/simulacionesController');
const {
  obtenerVolumenesSede,
  actualizarVolumenesSede,
} = require('../controllers/volumenesController');
const {
  getExamenes,
  createExamen,
  updateExamen,
  deleteExamen,
  obtenerRolesExamen,
  actualizarRolesExamen,
} = require('../controllers/examenesController');
const {
  getInsumos,
  createInsumo,
  updateInsumo,
  deleteInsumo,
} = require('../controllers/insumosController');
const { listarAuditoria } = require('../controllers/auditoriaController');

const soloAdmin = verificarRol([ROLES.ADMINISTRADOR]);
const adminOFinanzas = verificarRol([ROLES.ADMINISTRADOR, ROLES.FINANZAS]);
const adminOCoordinador = verificarRol([ROLES.ADMINISTRADOR, ROLES.COORDINADOR_SEDE]);

// Todas las rutas de este router requieren sesión válida.
router.use(verificarToken);
router.use(auditarMutaciones);

// Sedes: lectura para todos; costos fijos solo administración.
router.get('/sedes', getSedes);
router.post('/sedes', soloAdmin, createSede);
router.put('/sedes/:id', soloAdmin, updateSede);
router.get('/sedes/:id/costos-adicionales', getCostosAdicionalesSede);
router.post('/sedes/:id/costos-adicionales', soloAdmin, createCostoAdicionalSede);
router.put('/sedes/:id/costos-adicionales/:costoId', soloAdmin, updateCostoAdicionalSede);
router.delete('/sedes/:id/costos-adicionales/:costoId', soloAdmin, deleteCostoAdicionalSede);

// Volúmenes mensuales por sede y examen.
router.get('/volumenes/sede/:sedeId', obtenerVolumenesSede);
router.put('/volumenes/sede/:sedeId', adminOCoordinador, actualizarVolumenesSede);

// Nómina y roles: solo administración puede modificarlos.
router.get('/personal', getPersonal);
router.post('/personal', soloAdmin, createPersonal);
router.put('/personal/:id', soloAdmin, updatePersonal);

// Evaluador y simulador: cualquier rol autenticado puede consultar/proyectar.
router.get('/evaluador/sede/:sedeId', evaluarSede);
router.post('/simulador/escenario', simularEscenario);

// Historial de escenarios del simulador: guardar solo administración/finanzas.
router.get('/simulaciones', listarSimulaciones);
router.get('/simulaciones/:id', obtenerSimulacion);
router.post('/simulaciones', adminOFinanzas, guardarSimulacion);

// Exámenes: catálogo y parámetros de costo. Cambios solo administración.
router.get('/examenes', getExamenes);
router.post('/examenes', soloAdmin, createExamen);
router.get('/examenes/:id/roles', obtenerRolesExamen);
router.put('/examenes/:id/roles', soloAdmin, actualizarRolesExamen);
router.put('/examenes/:id', soloAdmin, updateExamen);
router.delete('/examenes/:id', soloAdmin, deleteExamen);

// Insumos: lectura abierta; cambios solo administración.
router.get('/insumos', getInsumos);
router.get('/insumos/:examenId', getInsumos);
router.post('/insumos', soloAdmin, createInsumo);
router.put('/insumos/:id', soloAdmin, updateInsumo);
router.delete('/insumos/:id', soloAdmin, deleteInsumo);

// Auditoría de cambios: solo administración.
router.get('/auditoria', soloAdmin, listarAuditoria);

module.exports = router;
