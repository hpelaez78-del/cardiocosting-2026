const test = require('node:test');
const assert = require('node:assert/strict');

const {
  validarExpresion,
  evaluarFormulaSegura,
} = require('../src/services/formulaEngine');
const { calcularCostoMinuto, calcularCostoExamen } = require('../src/services/costEngine');

test('las fórmulas por defecto son válidas', () => {
  const claves = [
    'costo_minuto',
    'costo_personal',
    'costo_insumos',
    'costo_fijo_unitario',
    'costo_total',
    'utilidad',
    'margen_pct',
  ];

  for (const clave of claves) {
    assert.doesNotThrow(() => validarExpresion(clave, require('../src/services/formulaEngine').DEFINICIONES[clave].expresion));
  }
});

test('rechaza variables no permitidas y expresiones inválidas', () => {
  assert.throws(() => validarExpresion('costo_minuto', 'sueldo_base / variable_desconocida'), /no está permitida/);
  assert.throws(() => validarExpresion('costo_minuto', 'sueldo_base /'), /Fórmula inválida/);
  assert.throws(() => validarExpresion('costo_minuto', 'min()'), /argumentos/);
  assert.throws(() => validarExpresion('costo_minuto', '__proto__'), /no está permitida/);
});

test('evalúa funciones matemáticas permitidas', () => {
  const resultado = evaluarFormulaSegura(
    'costo_minuto',
    {
      sueldo_base: 100,
      provisiones_pct: 0,
      horas_mes: 1,
    },
    { costo_minuto: 'max(100, round(sueldo_base / 3, 2))' }
  );

  assert.equal(resultado, 100);
});

test('permite reemplazar la fórmula de costo por minuto', () => {
  const resultado = calcularCostoMinuto(8_500_000, 52, 160, {
    costo_minuto: 'sueldo_base / horas_mes / 60',
  });

  assert.ok(Math.abs(resultado - 885.4166666666666) < 0.0001);
});

test('permite reemplazar la fórmula de costo total', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 10,
      min_asis: 0,
      insumos: 5000,
      cips: 1000,
      tarifa_convenio: 100000,
    },
    { medico: 2000, asistencial: 0 },
    { arriendo: 1000000, volumen: 100 },
    { costo_total: 'costo_personal + costo_insumos' }
  );

  assert.equal(resultado.costoPersonal, 20000);
  assert.equal(resultado.costoInsumos, 5000);
  assert.equal(resultado.costoTotal, 25000);
  assert.equal(resultado.utilidad, 75000);
});

test('la fórmula de insumos usa el detalle cuando existe', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 0,
      min_asis: 0,
      insumos_detalle: 7000,
      insumos_directos: 5000,
      tiene_detalle: 1,
      cips: 0,
      tarifa_convenio: 100000,
    },
    { medico: 0, asistencial: 0 },
    { arriendo: 0, volumen: 10 }
  );

  assert.equal(resultado.costoInsumos, 7000);
});

test('la fórmula de insumos usa el costo directo cuando no hay detalle', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 0,
      min_asis: 0,
      insumos_detalle: null,
      insumos_directos: 5000,
      tiene_detalle: 0,
      cips: 0,
      tarifa_convenio: 100000,
    },
    { medico: 0, asistencial: 0 },
    { arriendo: 0, volumen: 10 }
  );

  assert.equal(resultado.costoInsumos, 5000);
});

test('si una fórmula personalizada falla, usa la fórmula por defecto', () => {
  const original = console.error;
  console.error = () => {};

  try {
    const resultado = calcularCostoMinuto(8_500_000, 52, 160, {
      costo_minuto: 'sueldo_base / no_existe',
    });

    assert.ok(Math.abs(resultado - 1345.8333333333333) < 0.0001);
  } finally {
    console.error = original;
  }
});
