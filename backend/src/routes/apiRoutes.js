const express = require('express');
const router = express.Router();

const {
  verificarToken,
  verificarPermiso,
  verificarAlgunPermiso,
} = require('../middlewares/authMiddleware');
const { auditarMutaciones } = require('../middlewares/auditMiddleware');

const {
  createSede,
  getSedes,
  updateSede,
  getNominaAdministrativaSede,
  getCostosAdicionalesSede,
  createCostoAdicionalSede,
  updateCostoAdicionalSede,
  deleteCostoAdicionalSede,
} = require('../controllers/sedesController');
const {
  createPersonal,
  getPersonal,
  getDistribucionPersonalSede,
  updatePersonal,
  updatePersonalSedes,
  deletePersonal,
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
const {
  getEquipos,
  createEquipo,
  updateEquipo,
  deleteEquipo,
} = require('../controllers/equiposController');
const {
  getCostosGlobales,
  createCostoGlobal,
  updateCostoGlobal,
  deleteCostoGlobal,
} = require('../controllers/costosGlobalesController');
const { listarAuditoria } = require('../controllers/auditoriaController');
const {
  getUsuarios,
  createUsuario,
  updateUsuario,
  deleteUsuario,
} = require('../controllers/usuariosController');
const {
  getRoles,
  getPermisos,
  createRole,
  updateRole,
  deleteRole,
} = require('../controllers/rolesController');
const { getFormulas, updateFormula } = require('../controllers/formulasController');
const { getReferencias } = require('../controllers/referenciasController');
const {
  getCategoriasPersonal,
  createCategoriaPersonal,
  updateCategoriaPersonal,
  deleteCategoriaPersonal,
  getRubrosCostos,
  createRubroCosto,
  updateRubroCosto,
  deleteRubroCosto,
  getParametros,
  updateParametro,
} = require('../controllers/catalogosController');

// Todas las rutas de este router requieren sesión válida.
router.use(verificarToken);
router.use(auditarMutaciones);

// Datos mínimos para selectores; no exponen costos ni datos sensibles.
router.get('/referencias', getReferencias);

// Sedes: consulta y edición con permisos específicos.
router.get('/sedes', verificarPermiso('sedes.ver'), getSedes);
router.post('/sedes', verificarPermiso('sedes.editar'), createSede);
router.put('/sedes/:id', verificarPermiso('sedes.editar'), updateSede);

router.get(
  '/sedes/:id/nomina-administrativa',
  verificarPermiso('sedes.ver'),
  getNominaAdministrativaSede
);
router.get(
  '/sedes/:id/costos-adicionales',
  verificarPermiso('sedes.ver'),
  getCostosAdicionalesSede
);
router.post(
  '/sedes/:id/costos-adicionales',
  verificarPermiso('sedes.editar'),
  createCostoAdicionalSede
);
router.put(
  '/sedes/:id/costos-adicionales/:costoId',
  verificarPermiso('sedes.editar'),
  updateCostoAdicionalSede
);
router.delete(
  '/sedes/:id/costos-adicionales/:costoId',
  verificarPermiso('sedes.editar'),
  deleteCostoAdicionalSede
);

// Volúmenes mensuales por sede y examen.
router.get(
  '/volumenes/sede/:sedeId',
  verificarPermiso('volumenes.ver'),
  obtenerVolumenesSede
);
router.put(
  '/volumenes/sede/:sedeId',
  verificarPermiso('volumenes.editar'),
  actualizarVolumenesSede
);

// Nómina y roles.
router.get('/personal', verificarPermiso('personal.ver'), getPersonal);
router.get(
  '/personal/:id/distribucion-sede',
  verificarPermiso('personal.ver'),
  getDistribucionPersonalSede
);
router.post('/personal', verificarPermiso('personal.editar'), createPersonal);
router.put('/personal/:id', verificarPermiso('personal.editar'), updatePersonal);
router.put('/personal/:id/sedes', verificarPermiso('personal.editar'), updatePersonalSedes);
router.delete('/personal/:id', verificarPermiso('personal.editar'), deletePersonal);

// Evaluador y simulador.
router.get(
  '/evaluador/sede/:sedeId',
  verificarAlgunPermiso(['evaluador.ver', 'simulador.ver']),
  evaluarSede
);
router.post('/simulador/escenario', verificarPermiso('simulador.ver'), simularEscenario);

// Historial de escenarios del simulador.
router.get('/simulaciones', verificarPermiso('simulador.ver'), listarSimulaciones);
router.get('/simulaciones/:id', verificarPermiso('simulador.ver'), obtenerSimulacion);
router.post('/simulaciones', verificarPermiso('simulador.guardar'), guardarSimulacion);

// Exámenes y roles adicionales.
router.get('/examenes', verificarPermiso('examenes.ver'), getExamenes);
router.post('/examenes', verificarPermiso('examenes.editar'), createExamen);
router.get('/examenes/:id/roles', verificarPermiso('examenes.ver'), obtenerRolesExamen);
router.put('/examenes/:id/roles', verificarPermiso('examenes.editar'), actualizarRolesExamen);
router.put('/examenes/:id', verificarPermiso('examenes.editar'), updateExamen);
router.delete('/examenes/:id', verificarPermiso('examenes.editar'), deleteExamen);

// Insumos.
router.get('/insumos', verificarPermiso('insumos.ver'), getInsumos);
router.get('/insumos/:examenId', verificarPermiso('insumos.ver'), getInsumos);
router.post('/insumos', verificarPermiso('insumos.editar'), createInsumo);
router.put('/insumos/:id', verificarPermiso('insumos.editar'), updateInsumo);
router.delete('/insumos/:id', verificarPermiso('insumos.editar'), deleteInsumo);

// Equipos y depreciaciones.
router.get('/equipos', verificarPermiso('equipos.ver'), getEquipos);
router.post('/equipos', verificarPermiso('equipos.editar'), createEquipo);
router.put('/equipos/:id', verificarPermiso('equipos.editar'), updateEquipo);
router.delete('/equipos/:id', verificarPermiso('equipos.editar'), deleteEquipo);

// Costos globales de la compañía.
router.get('/costos-globales', verificarPermiso('globales.ver'), getCostosGlobales);
router.post('/costos-globales', verificarPermiso('globales.editar'), createCostoGlobal);
router.put('/costos-globales/:id', verificarPermiso('globales.editar'), updateCostoGlobal);
router.delete('/costos-globales/:id', verificarPermiso('globales.editar'), deleteCostoGlobal);

// Auditoría.
router.get('/auditoria', verificarPermiso('auditoria.ver'), listarAuditoria);

// Configuración: usuarios.
router.get('/usuarios', verificarPermiso('usuarios.ver'), getUsuarios);
router.post('/usuarios', verificarPermiso('usuarios.editar'), createUsuario);
router.put('/usuarios/:id', verificarPermiso('usuarios.editar'), updateUsuario);
router.delete('/usuarios/:id', verificarPermiso('usuarios.editar'), deleteUsuario);

// Configuración: roles y permisos. Los usuarios también pueden consultar roles para su formulario.
router.get(
  '/roles',
  verificarAlgunPermiso(['roles.ver', 'usuarios.ver']),
  getRoles
);
router.post('/roles', verificarPermiso('roles.editar'), createRole);
router.put('/roles/:id', verificarPermiso('roles.editar'), updateRole);
router.delete('/roles/:id', verificarPermiso('roles.editar'), deleteRole);
router.get('/permisos', verificarPermiso('roles.ver'), getPermisos);

// Configuración: fórmulas de costos.
router.get('/formulas', verificarPermiso('formulas.ver'), getFormulas);
router.put('/formulas/:clave', verificarPermiso('formulas.editar'), updateFormula);

// Configuración: parámetros de costos.
router.get('/parametros', verificarPermiso('parametros.ver'), getParametros);
router.put('/parametros/:clave', verificarPermiso('parametros.editar'), updateParametro);

// Configuración: catálogos de categorías de personal y rubros de costos.
router.get('/categorias-personal', verificarPermiso('catalogos.ver'), getCategoriasPersonal);
router.post('/categorias-personal', verificarPermiso('catalogos.editar'), createCategoriaPersonal);
router.put('/categorias-personal/:id', verificarPermiso('catalogos.editar'), updateCategoriaPersonal);
router.delete('/categorias-personal/:id', verificarPermiso('catalogos.editar'), deleteCategoriaPersonal);
router.get('/rubros-costos', verificarPermiso('catalogos.ver'), getRubrosCostos);
router.post('/rubros-costos', verificarPermiso('catalogos.editar'), createRubroCosto);
router.put('/rubros-costos/:id', verificarPermiso('catalogos.editar'), updateRubroCosto);
router.delete('/rubros-costos/:id', verificarPermiso('catalogos.editar'), deleteRubroCosto);

module.exports = router;
