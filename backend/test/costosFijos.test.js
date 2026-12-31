const test = require('node:test');
const assert = require('node:assert/strict');

const {
  construirCostosFijosPorRubro,
  totalCostosFijosPorRubro,
} = require('../src/services/costosFijosService');
const {
  normalizarMetodoCosto,
} = require('../src/services/rolesExtraService');

test('agrupa costos fijos por rubro e incluye la nómina administrativa de Personal', () => {
  const rubros = [
    { id: 'arrendamiento', nombre: 'Arrendamiento', grupo: 'Infraestructura', orden: 1 },
    { id: 'servicios_publicos', nombre: 'Servicios públicos', grupo: 'Infraestructura', orden: 2 },
    { id: 'nomina_administrativa', nombre: 'Nómina administrativa', grupo: 'Personal', orden: 3 },
    { id: 'mantenimiento', nombre: 'Mantenimiento', grupo: 'Infraestructura', orden: 4 },
    { id: 'seguridad', nombre: 'Seguridad', grupo: 'Infraestructura', orden: 5 },
  ];

  const resultado = construirCostosFijosPorRubro({
    sede: {
      arriendo: 1000,
      servicios: 500,
      admin: 2000,
      nomina_admin_personal: 300,
      mtto: 400,
    },
    adicionales: [
      { rubro_id: 'servicios_publicos', valor_mensual: 50 },
      { rubro_id: 'seguridad', valor_mensual: 70 },
    ],
    rubros,
  });

  const montos = Object.fromEntries(resultado.map((rubro) => [rubro.rubroId, rubro.valorMensual]));
  assert.equal(montos.nomina_administrativa, 2300);
  assert.equal(montos.servicios_publicos, 550);
  assert.equal(montos.seguridad, 70);
  assert.equal(totalCostosFijosPorRubro(resultado), 4320);
});

test('incluye indirectos de personal directo y costos globales en el detalle de la sede', () => {
  const resultado = construirCostosFijosPorRubro({
    sede: {
      arriendo: 1000,
      indirectos_personal: 450,
      costos_globales: 250,
    },
    adicionales: [],
    rubros: [],
  });

  const montos = Object.fromEntries(resultado.map((rubro) => [rubro.rubroId, rubro.valorMensual]));
  assert.equal(montos.indirectos_personal_directo, 450);
  assert.equal(montos.costos_globales_distribuidos, 250);
  assert.equal(totalCostosFijosPorRubro(resultado), 1700);
});

test('normaliza el método de costo y conserva compatibilidad con tipo de vinculación', () => {
  assert.equal(normalizarMetodoCosto({ metodo_costo: 'minutos' }), 'minutos');
  assert.equal(normalizarMetodoCosto({ metodo_costo: 'fijo_examen' }), 'fijo_examen');
  assert.equal(normalizarMetodoCosto({ metodo_costo: 'nomina_sede' }), 'nomina_sede');
  assert.equal(normalizarMetodoCosto({ metodo_costo: 'nomina_distribuida' }), 'nomina_distribuida');
  assert.equal(normalizarMetodoCosto({ tipo_vinculacion: 'honorarios' }), 'fijo_examen');
  assert.equal(normalizarMetodoCosto({ tipo_vinculacion: 'directo' }), 'minutos');
});
