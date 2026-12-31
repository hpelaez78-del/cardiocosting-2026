const test = require('node:test');
const assert = require('node:assert/strict');

const {
  distribuirNominaPorVolumen,
} = require('../src/services/nominaAdminService');

test('distribuye la nómina administrativa por volumen y conserva el total', () => {
  const sedes = [
    { id: 'colsubsidio', volumen: 1 },
    { id: 'keralty', volumen: 1 },
    { id: 'girardot', volumen: 258 },
    { id: 'espinal', volumen: 600 },
    { id: 'honda', volumen: 400 },
    { id: 'ibague', volumen: 2500 },
  ];
  const total = 12160000;
  const resultado = distribuirNominaPorVolumen(total, sedes);
  const suma = Array.from(resultado.values()).reduce((acumulado, valor) => acumulado + valor, 0);

  assert.equal(resultado.get('ibague'), 8085106.39);
  assert.equal(resultado.get('espinal'), 1940425.53);
  assert.equal(resultado.get('honda'), 1293617.02);
  assert.equal(resultado.get('girardot'), 834382.98);
  assert.equal(resultado.get('colsubsidio'), 3234.04);
  assert.equal(suma, total);
});

test('reparte los centavos sobrantes sin perder dinero', () => {
  const resultado = distribuirNominaPorVolumen(100, [
    { id: 'a', volumen: 1 },
    { id: 'b', volumen: 1 },
    { id: 'c', volumen: 1 },
  ]);

  assert.equal(Array.from(resultado.values()).reduce((suma, valor) => suma + valor, 0), 100);
  assert.deepEqual(Array.from(resultado.values()).sort(), [33.33, 33.33, 33.34]);
});

test('no distribuye si no hay volumen o no hay nómina', () => {
  const sinVolumen = distribuirNominaPorVolumen(100, [
    { id: 'a', volumen: 0 },
    { id: 'b', volumen: 0 },
  ]);
  assert.equal(sinVolumen.get('a'), 0);
  assert.equal(sinVolumen.get('b'), 0);

  const sinNomina = distribuirNominaPorVolumen(0, [{ id: 'a', volumen: 10 }]);
  assert.equal(sinNomina.get('a'), 0);
});
