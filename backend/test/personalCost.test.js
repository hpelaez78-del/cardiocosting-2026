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

test('separa el costo de personal directo y honorarios', () => {
  const resultado = construirDetallePersonal({
    examen: { min_medico: 10, min_asis: 0 },
    rolesMap: { medico: 100, anestesista: 200 },
    rolesInfo: {
      medico: { cargo: 'Médico', tipo_vinculacion: 'honorarios' },
      anestesista: { cargo: 'Anestesista', tipo_vinculacion: 'honorarios' },
    },
    minutosRoles: [{ rolId: 'anestesista', minutos: 5 }],
  });

  assert.equal(resultado.costoPersonalDirecto, 0);
  assert.equal(resultado.costoPersonalHonorarios, 2000);
  assert.equal(resultado.costoPersonalExtra, 1000);
  assert.equal(resultado.costoPersonalExtraHonorarios, 1000);
  assert.equal(resultado.detallePersonal.length, 2);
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
      costoPersonalExtra: 3500,
      costoPersonalExtraDirecto: 1000,
      costoPersonalExtraHonorarios: 2500,
    },
    { medico: 0, asistencial: 0 },
    { arriendo: 0, volumen: 10 }
  );

  assert.equal(resultado.costoPersonal, 3500);
  assert.equal(resultado.costoPersonalDirecto, 1000);
  assert.equal(resultado.costoPersonalHonorarios, 2500);
  assert.equal(resultado.costoTotal, 3500);
});
