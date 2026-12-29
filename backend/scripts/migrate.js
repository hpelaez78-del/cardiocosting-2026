#!/usr/bin/env node
/**
 * Aplica en orden los archivos SQL de database/migrations/ que aún no estén
 * registrados en la tabla `migraciones`. Cada archivo se ejecuta en una transacción.
 */
require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const pool = require('../src/config/db');

const directorio = path.resolve(__dirname, '..', '..', 'database', 'migrations');

const principal = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migraciones (
      nombre VARCHAR(255) PRIMARY KEY,
      aplicada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
  `);

  if (!fs.existsSync(directorio)) {
    console.log('No existe la carpeta de migraciones; no hay nada que aplicar.');
    return;
  }

  const archivos = fs
    .readdirSync(directorio)
    .filter((archivo) => archivo.endsWith('.sql'))
    .sort();

  const aplicadasRes = await pool.query('SELECT nombre FROM migraciones;');
  const aplicadas = new Set(aplicadasRes.rows.map((fila) => fila.nombre));

  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) {
      console.log(`[MIGRACIÓN] ${archivo} ya estaba aplicada.`);
      continue;
    }

    const sql = fs.readFileSync(path.join(directorio, archivo), 'utf8');
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO migraciones (nombre) VALUES ($1);', [archivo]);
      await client.query('COMMIT');
      console.log(`[MIGRACIÓN] ${archivo} aplicada.`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw new Error(`Falló ${archivo}: ${error.message}`);
    } finally {
      client.release();
    }
  }
};

principal()
  .catch((error) => {
    console.error('[ERROR]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
