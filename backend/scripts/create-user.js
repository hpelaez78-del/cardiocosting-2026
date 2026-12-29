#!/usr/bin/env node
/**
 * Crea o actualiza un usuario del sistema con contraseña cifrada.
 *
 * Uso:
 *   npm run create-user -- --email admin@dominio.com --password "ClaveSegura123" \
 *     --nombre "Administrador" --rol ADMINISTRADOR --sede ibague
 *
 * La contraseña también puede pasarse por la variable de entorno USUARIO_PASSWORD
 * para evitar que quede en el historial del shell.
 */
require('dotenv').config();

const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');

const argumentos = process.argv.slice(2);

const opcion = (nombre) => {
  const indice = argumentos.indexOf(`--${nombre}`);
  return indice >= 0 ? argumentos[indice + 1] : undefined;
};

const email = opcion('email');
const password = opcion('password') || process.env.USUARIO_PASSWORD;
const nombre = opcion('nombre') || 'Administrador';
const rol = opcion('rol') || 'ADMINISTRADOR';
const sede = opcion('sede');

const salirConError = (mensaje) => {
  console.error(`[ERROR] ${mensaje}`);
  process.exitCode = 1;
};

const principal = async () => {
  if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    salirConError('Indica un correo válido con --email.');
    return;
  }

  if (!password || password.length < 10 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    salirConError('La contraseña debe tener al menos 10 caracteres, con letras y números.');
    return;
  }

  if (nombre.trim().length < 2) {
    salirConError('El nombre debe tener al menos 2 caracteres.');
    return;
  }

  const rolRes = await pool.query(
    'SELECT id, nombre FROM roles WHERE UPPER(nombre) = UPPER($1) LIMIT 1;',
    [rol.trim()]
  );

  if (rolRes.rows.length === 0) {
    salirConError(`El rol "${rol}" no existe en la tabla roles.`);
    return;
  }

  let sedeId = null;

  if (sede) {
    const sedeRes = await pool.query('SELECT id FROM sedes WHERE id = $1;', [sede.trim()]);

    if (sedeRes.rows.length === 0) {
      salirConError(`La sede "${sede}" no existe.`);
      return;
    }

    sedeId = sede.trim();
  }

  const hash = await bcrypt.hash(password, 12);

  const result = await pool.query(
    `INSERT INTO usuarios (nombre, email, password_hash, role_id, sede_id, activo)
     VALUES ($1, LOWER($2), $3, $4, $5, TRUE)
     ON CONFLICT (email)
     DO UPDATE SET
       nombre = EXCLUDED.nombre,
       password_hash = EXCLUDED.password_hash,
       role_id = EXCLUDED.role_id,
       sede_id = EXCLUDED.sede_id,
       activo = TRUE
     RETURNING id, email;`,
    [nombre.trim(), email.trim(), hash, rolRes.rows[0].id, sedeId]
  );

  console.log(`Usuario creado/actualizado: ${result.rows[0].email} (id ${result.rows[0].id}).`);
};

principal()
  .catch((error) => {
    console.error('[ERROR]', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
