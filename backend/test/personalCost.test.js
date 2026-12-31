const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calcularCostoExamen,
} = require('../src/services/costEngine');
const {
  construirDetallePersonal,
} = require('../src/services/rolesExtraService');
const { validarTipoVinculacion } = require('../src/utils/validators');

test('clasifica roles como directos u honorarios', () => {
  assert.equal(validarTipoVinculacion('directo'), 'directo');
  assert.equal(validarTipoVinculacion(' HONORARIOS '), 'honorarios');
  assert.throws(() => validarTipoVinculacion('contrato'), /honorarios/);
});

test('costea directos por minutos y honorarios con costo fijo por examen', () => {
  const resultado = construirDetallePersonal({
    rolesMap: { medico: 100, asistencial: 50, anestesista: 200 },
    rolesInfo: {
      medico: { cargo: 'Médico', metodo_costo: 'fijo_examen' },
      asistencial: { cargo: 'Enfermera', metodo_costo: 'minutos' },
      anestesista: { cargo: 'Anestesista', metodo_costo: 'minutos' },
    },
    minutosRoles: [
      { rolId: 'asistencial', minutos: 5 },
      { rolId: 'anestesista', minutos: 5 },
    ],
    honorariosFijos: [
      { rolId: 'medico', costoFijo: 50000 },
    ],
  });

  assert.equal(resultado.costoPersonalDirecto, 5 * 50 + 5 * 200);
  assert.equal(resultado.costoPersonalHonorarios, 50000);
  assert.equal(resultado.costoHonorariosFijos, 50000);
  assert.equal(resultado.costoPersonalExtra, 5 * 50 + 5 * 200);
  assert.equal(resultado.costoPersonalAsistencial, 250);
  assert.equal(resultado.costoPersonalMedico, 0);
  assert.equal(resultado.detallePersonal.length, 3);
  assert.ok(resultado.detallePersonal.every((rol) => rol.tipoVinculacion === 'honorarios' || rol.minutos > 0));
});

test('el costo personal por defecto incluye directos y honorarios', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 0,
      min_asis: 0,
      insumos: 0,
      cips: 0,
      tarifa_convenio: 0,
      costoPersonalDirecto: 1000,
      costoPersonalHonorarios: 2500,
      costoPersonalExtra: 1000,
      costoPersonalExtraDirecto: 1000,
    },
    { medico: 0, asistencial: 0 },
    { arriendo: 0, volumen: 10 }
  );

  assert.equal(resultado.costoPersonal, 3500);
  assert.equal(resultado.costoPersonalDirecto, 1000);
  assert.equal(resultado.costoPersonalHonorarios, 2500);
  assert.equal(resultado.costoTotal, 3500);
});
