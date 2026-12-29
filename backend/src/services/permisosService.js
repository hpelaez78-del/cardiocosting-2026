const pool = require('../config/db');

const ROL_SUPERUSUARIO = 'ADMINISTRADOR';

const listarPermisos = async (client = pool) => {
  const result = await client.query(
    `SELECT clave, grupo, nombre, descripcion
     FROM permisos
     ORDER BY grupo ASC, nombre ASC;`
  );

  return result.rows;
};

const obtenerPermisosRol = async (roleId, rolNombre, client = pool) => {
  if (String(rolNombre || '').toUpperCase() === ROL_SUPERUSUARIO) {
    const result = await client.query(
      `SELECT clave
       FROM permisos
       ORDER BY grupo ASC, nombre ASC;`
    );
    return result.rows.map((fila) => fila.clave);
  }

  const result = await client.query(
    `SELECT p.clave
     FROM rol_permisos rp
     JOIN permisos p ON p.clave = rp.permiso_clave
     WHERE rp.role_id = $1
     ORDER BY p.grupo ASC, p.nombre ASC;`,
    [roleId]
  );

  return result.rows.map((fila) => fila.clave);
};

module.exports = {
  ROL_SUPERUSUARIO,
  listarPermisos,
  obtenerPermisosRol,
};
