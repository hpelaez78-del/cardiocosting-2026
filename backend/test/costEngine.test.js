const test = require('node:test');
const assert = require('node:assert/strict');

const {
  calcularCostoMinuto,
  calcularCostoExamen,
  distribuirVolumenSedeEntero,
} = require('../src/services/costEngine');

test('calcularCostoMinuto incluye provisiones y divide entre horas y minutos', () => {
  const resultado = calcularCostoMinuto(8_500_000, 52, 160);

  // 8.500.000 * 1,52 / 160 / 60
  assert.ok(Math.abs(resultado - 1345.8333333333333) < 0.0001);
});

test('calcularCostoMinuto evita dividir por cero o entre horas negativas', () => {
  assert.equal(calcularCostoMinuto(1_000_000, 50, 0), 0);
  assert.equal(calcularCostoMinuto(1_000_000, 50, -10), 0);
});

test('calcularCostoExamen suma personal, insumos, depreciación y fijo prorrateado', () => {
  const examen = {
    min_medico: 10,
    min_asis: 20,
    insumos: 5000,
    cips: 1000,
    tarifa_convenio: 100000,
  };
  const roles = { medico: 2000, asistencial: 500 };
  const sede = { arriendo: 1_000_000, servicios: 200_000, admin: 500_000, mtto: 300_000, volumen: 100 };

  const resultado = calcularCostoExamen(examen, roles, sede);

  assert.equal(resultado.costoPersonal, 10 * 2000 + 20 * 500);
  assert.equal(resultado.costoInsumos, 5000);
  assert.equal(resultado.costoFijoProrrateado, 20_000);
  assert.equal(resultado.costoTotal, 30_000 + 5_000 + 1_000 + 20_000);
  assert.equal(resultado.utilidad, 100000 - 56_000);
  assert.ok(Math.abs(resultado.margenPct - 44) < 0.0001);
});

test('calcularCostoExamen suma los costos fijos adicionales de la sede', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 0,
      min_asis: 0,
      insumos: 0,
      cips: 0,
      tarifa_convenio: 100000,
    },
    { medico: 0, asistencial: 0 },
    {
      arriendo: 100000,
      servicios: 0,
      admin: 0,
      mtto: 0,
      otros_costos_fijos: 150000,
      volumen: 10,
    }
  );

  assert.equal(resultado.costoFijoProrrateado, 25000);
});

test('calcularCostoExamen suma el costo de roles adicionales', () => {
  const resultado = calcularCostoExamen(
    {
      min_medico: 1,
      min_asis: 1,
      insumos: 0,
      cips: 0,
      tarifa_convenio: 100000,
      costoPersonalExtra: 25000,
    },
    { medico: 1000, asistencial: 500 },
    { arriendo: 0, servicios: 0, admin: 0, mtto: 0, volumen: 10 }
  );

  assert.equal(resultado.costoPersonalExtra, 25000);
  assert.equal(resultado.costoPersonal, 1000 + 500 + 25000);
  assert.equal(resultado.costoTotal, 1000 + 500 + 25000);
});

test('calcularCostoExamen deja margenPct en null si la tarifa es cero', () => {
  const resultado = calcularCostoExamen(
    { min_medico: 1, min_asis: 1, insumos: 100, cips: 100, tarifa_convenio: 0 },
    { medico: 1000, asistencial: 1000 },
    { arriendo: 1000, servicios: 0, admin: 0, mtto: 0, volumen: 10 }
  );

  assert.equal(resultado.margenPct, null);
  assert.ok(resultado.utilidad < 0);
});

test('distribuirVolumenSedeEntero conserva la proporción y suma exactamente la sede', () => {
  const examenes = [
    { id: 'a', vol_mes: 700 },
    { id: 'b', vol_mes: 300 },
  ];

  const distribuidos = distribuirVolumenSedeEntero(examenes, 1000);

  assert.equal(distribuidos[0].vol_mes, 700);
  assert.equal(distribuidos[1].vol_mes, 300);
  assert.equal(distribuidos.reduce((suma, e) => suma + e.vol_mes, 0), 1000);
});

test('distribuirVolumenSedeEntero reparte enteros cuando la proporción no es exacta', () => {
  const examenes = [
    { id: 'a', vol_mes: 1 },
    { id: 'b', vol_mes: 1 },
    { id: 'c', vol_mes: 1 },
  ];

  const distribuidos = distribuirVolumenSedeEntero(examenes, 10);

  assert.ok(distribuidos.every((e) => Number.isInteger(e.vol_mes)));
  assert.equal(distribuidos.reduce((suma, e) => suma + e.vol_mes, 0), 10);
  assert.deepEqual(
    distribuidos.map((e) => e.vol_mes).sort((a, b) => b - a),
    [4, 3, 3]
  );
});

test('distribuirVolumenSedeEntero devuelve cero si no hay volumen o pesos', () => {
  assert.equal(distribuirVolumenSedeEntero([{ id: 'a', vol_mes: 0 }], 500)[0].vol_mes, 0);
  assert.equal(distribuirVolumenSedeEntero([{ id: 'a', vol_mes: 100 }], 0)[0].vol_mes, 0);
});
