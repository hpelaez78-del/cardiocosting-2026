#!/usr/bin/env node
/**
 * Aplica en orden los archivos SQL de database/migrations/ que aún no estén
 * registrados en la tabla `migraciones`. Cada archivo se ejecuta en una transacción.
 */
require('dotenv').config();

const pool = require('../src/config/db');
const { ejecutarMigraciones } = require('../src/services/migracionesService');

const principal = async () => {
  await ejecutarMigraciones(pool);
};

principal()
  .catch((error) => {
    console.error('[ERROR]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
