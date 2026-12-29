const { Pool } = require('pg');
const { insertarTarifasReferencia } = require('../services/tarifasService');
require('dotenv').config();

const databaseUrl = process.env.DATABASE_URL;
const usandoDatabaseUrl = Boolean(databaseUrl);
const required = usandoDatabaseUrl ? [] : ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'];
const missing = required.filter((variable) => !process.env[variable]);

if (missing.length > 0) {
  console.error(`[FATAL] Variables de entorno no configuradas: ${missing.join(', ')}`);
  process.exit(1);
}

const sslSolicitado =
  process.env.DB_SSL === 'true' ||
  (process.env.DB_SSL !== 'false' && /sslmode=require/i.test(databaseUrl || ''));

const poolConfig = usandoDatabaseUrl
  ? { connectionString: databaseUrl }
  : {
      host: process.env.DB_HOST,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      port: parseInt(process.env.DB_PORT, 10) || 5432,
    };

if (sslSolicitado) {
  poolConfig.ssl = { rejectUnauthorized: false };
}

const nombreBase = usandoDatabaseUrl
  ? (() => {
      try {
        const nombre = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\/+/, ''));
        return nombre || 'DATABASE_URL';
      } catch {
        return 'DATABASE_URL';
      }
    })()
  : process.env.DB_NAME;

const pool = new Pool({
  ...poolConfig,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

console.log(
  `[DB] Pool configurado con ${usandoDatabaseUrl ? 'DATABASE_URL' : 'DB_*'}${sslSolicitado ? ' y SSL' : ''}.`
);

pool.on('error', (err) => {
  console.error('[DB] Error inesperado en cliente del pool:', err.message);
});

/**
 * Crea el convenio «General» si no existe y completa sus tarifas faltantes
 * tomando la tarifa SOAT de referencia de cada examen. Nunca inserta ceros
 * artificiales: si una tarifa queda en 0 es porque se configuró explícitamente.
 */
const ensureDefaultConvenio = async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    // Evita condiciones de carrera si arrancan dos instancias a la vez.
    await client.query('SELECT pg_advisory_xact_lock(542001);');

    const existing = await client.query(`
      SELECT id, nombre_eps
      FROM convenios
      WHERE LOWER(TRIM(nombre_eps)) = 'general'
      ORDER BY id
      LIMIT 1;
    `);

    let convenio = existing.rows[0];

    if (!convenio) {
      const created = await client.query(`
        INSERT INTO convenios (nombre_eps, fecha_ultimo_reajuste)
        VALUES ('General', CURRENT_DATE)
        RETURNING id, nombre_eps;
      `);
      convenio = created.rows[0];
      console.log('[DB] Convenio General creado.');
    }

    const tarifasInsertadas = await insertarTarifasReferencia(client, convenio.id);

    await client.query('COMMIT');

    if (tarifasInsertadas > 0) {
      console.log(`[DB] Tarifas de referencia agregadas al convenio General: ${tarifasInsertadas}.`);
    }

    return convenio;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[DB] Error al asegurar el convenio General:', error.message);
    throw error;
  } finally {
    client.release();
  }
};

pool.connect()
  .then((client) => {
    console.log(`[DB] Conexión a PostgreSQL (${nombreBase}) establecida correctamente.`);
    client.release();
  })
  .catch((err) => {
    console.error('[DB] Error al conectar con la base de datos:', err.message);
  });

module.exports = pool;
module.exports.ensureDefaultConvenio = ensureDefaultConvenio;
