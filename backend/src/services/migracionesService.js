const fs = require('node:fs');
const path = require('node:path');

/**
 * Aplica en orden los archivos SQL de database/migrations/ que todavía no
 * estén registrados en la tabla `migraciones`. Cada archivo corre en su
 * propia transacción. Usa un advisory lock para evitar carreras entre
 * instancias que arrancan al mismo tiempo.
 */
const directorio = path.resolve(__dirname, '..', '..', '..', 'database', 'migrations');
const LOCK_MIGRACIONES = 542002;

const ejecutarMigraciones = async (pool) => {
  const client = await pool.connect();

  try {
    await client.query('SELECT pg_advisory_lock($1);', [LOCK_MIGRACIONES]);
    await client.query(`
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

    const aplicadasRes = await client.query('SELECT nombre FROM migraciones;');
    const aplicadas = new Set(aplicadasRes.rows.map((fila) => fila.nombre));

    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) {
        console.log(`[MIGRACIÓN] ${archivo} ya estaba aplicada.`);
        continue;
      }

      const sql = fs.readFileSync(path.join(directorio, archivo), 'utf8');

      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO migraciones (nombre) VALUES ($1);', [archivo]);
        await client.query('COMMIT');
        console.log(`[MIGRACIÓN] ${archivo} aplicada.`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`Falló ${archivo}: ${error.message}`);
      }
    }
  } finally {
    try {
      await client.query('SELECT pg_advisory_unlock($1);', [LOCK_MIGRACIONES]);
    } catch {
      // La conexión pudo haberse cerrado durante un error.
    }
    client.release();
  }
};

module.exports = { ejecutarMigraciones };
