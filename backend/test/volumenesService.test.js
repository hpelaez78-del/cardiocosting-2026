const test = require('node:test');
const assert = require('node:assert/strict');

const {
  aplicarVolumenesSede,
  construirPesosVolumen,
} = require('../src/services/volumenesService');

test('aplicarVolumenesSede usa los volúmenes explícitos y pone en 0 los exámenes sin fila', () => {
  const examenes = [
    { id: 'a', volumen_mes_proyectado: 100 },
    { id: 'b', volumen_mes_proyectado: 100 },
  ];
  const explicitos = new Map([['a', 30]]);

  const resultado = aplicarVolumenesSede(examenes, explicitos, 1000);

  assert.deepEqual(resultado.filas.map((e) => e.vol_mes), [30, 0]);
  assert.equal(resultado.total, 30);
});

test('aplicarVolumenesSede reparte la sede si no hay volúmenes explícitos', () => {
  const examenes = [
    { id: 'a', vol_mes: 700 },
    { id: 'b', vol_mes: 300 },
  ];

  const resultado = aplicarVolumenesSede(examenes, null, 1000);

  assert.deepEqual(resultado.filas.map((e) => e.vol_mes), [700, 300]);
  assert.equal(resultado.total, 1000);
});

test('construirPesosVolumen toma los explícitos o los globales como respaldo', () => {
  const examenes = [
    { id: 'a', vol_mes: 700 },
    { id: 'b', vol_mes: 300 },
  ];

  const conExplicitos = construirPesosVolumen(examenes, new Map([['a', 40]]));
  assert.deepEqual(conExplicitos.map((e) => e.vol_mes), [40, 0]);

  const sinExplicitos = construirPesosVolumen(examenes, null);
  assert.deepEqual(sinExplicitos.map((e) => e.vol_mes), [700, 300]);
});
