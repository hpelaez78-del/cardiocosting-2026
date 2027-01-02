const test = require('node:test');
const assert = require('node:assert/strict');

const {
  distribuirNominaPorVolumen,
  distribuirCostoEntreSedes,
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

test('un cargo administrativo con una sola sede recibe el 100% aunque no tenga volumen', () => {
  const resultado = distribuirCostoEntreSedes(1000, [
    { id: 'ibague', volumen: 0 },
  ]);

  assert.equal(resultado.get('ibague'), 1000);
});

test('un cargo administrativo compartido se reparte solo entre sus sedes seleccionadas', () => {
  const resultado = distribuirCostoEntreSedes(1000, [
    { id: 'ibague', volumen: 3 },
    { id: 'girardot', volumen: 1 },
  ]);

  assert.equal(resultado.get('ibague'), 750);
  assert.equal(resultado.get('girardot'), 250);
  assert.equal(resultado.get('honda'), undefined);
  assert.equal(
    Array.from(resultado.values()).reduce((suma, valor) => suma + valor, 0),
    1000
  );
});

test('si las sedes administrativas no tienen volumen, reparte por partes iguales', () => {
  const resultado = distribuirCostoEntreSedes(1000, [
    { id: 'a', volumen: 0 },
    { id: 'b', volumen: 0 },
  ]);

  assert.equal(resultado.get('a'), 500);
  assert.equal(resultado.get('b'), 500);
});
