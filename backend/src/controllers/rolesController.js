const pool = require('../config/db');
const { responderError, errorHttp } = require('../utils/httpErrors');
const { errorValidacion, validarTexto, validarTextoOpcional, validarIdNumerico } = require('../utils/validators');
const { listarPermisos } = require('../services/permisosService');

const normalizarPermisos = async (permisos) => {
  if (permisos === undefined) {
    return [];
  }

  if (!Array.isArray(permisos)) {
    throw errorValidacion('Los permisos deben enviarse como una lista.');
  }

  const catalogo = await listarPermisos();
  const disponibles = new Set(catalogo.map((permiso) => permiso.clave));
  const resultado = new Set();

  for (const permiso of permisos) {
    if (typeof permiso !== 'string' || !disponibles.has(permiso)) {
      throw errorValidacion(`El permiso "${String(permiso)}" no existe.`);
    }

    resultado.add(permiso);
  }

  // Editar implica poder ver el módulo. Guardar escenarios implica ver el simulador.
  for (const permiso of Array.from(resultado)) {
    if (permiso.endsWith('.editar')) {
      resultado.add(permiso.replace(/\.editar$/, '.ver'));
    }
  }

  if (resultado.has('simulador.guardar')) {
    resultado.add('simulador.ver');
  }

  return Array.from(resultado).sort();
};

const obtenerRol = async (id) => {
  const result = await pool.query(
    `SELECT id, nombre, descripcion
     FROM roles
     WHERE id = $1;`,
    [id]
  );

  return result.rows[0] || null;
};

const obtenerPermisosDeRol = async (rol) => {
  if (String(rol.nombre || '').toUpperCase() === 'ADMINISTRADOR') {
    const catalogo = await listarPermisos();
    return catalogo.map((permiso) => permiso.clave);
  }

  const result = await pool.query(
    `SELECT permiso_clave
     FROM rol_permisos
     WHERE role_id = $1
     ORDER BY permiso_clave ASC;`,
    [rol.id]
  );

  return result.rows.map((fila) => fila.permiso_clave);
};

const getRoles = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, nombre, descripcion
       FROM roles
       ORDER BY id ASC;`
    );

    const roles = await Promise.all(
      result.rows.map(async (rol) => ({
        ...rol,
        protegido: String(rol.nombre || '').toUpperCase() === 'ADMINISTRADOR',
        permisos: await obtenerPermisosDeRol(rol),
      }))
    );

    return res.json(roles);
  } catch (error) {
    return responderError(res, error, 'getRoles');
  }
};

const getPermisos = async (req, res) => {
  try {
    return res.json(await listarPermisos());
  } catch (error) {
    return responderError(res, error, 'getPermisos');
  }
};

const createRole = async (req, res) => {
  const body = req.body || {};

  try {
    const nombre = validarTexto(body.nombre, { campo: 'El nombre del rol', max: 50, min: 2 });
    const descripcion = validarTextoOpcional(body.descripcion, {
      campo: 'La descripción del rol',
      max: 300,
    });

    if (nombre.toUpperCase() === 'ADMINISTRADOR') {
      throw errorValidacion('El nombre ADMINISTRADOR está reservado para el rol del sistema.');
    }

    const permisos = await normalizarPermisos(body.permisos);

    const duplicado = await pool.query(
      'SELECT id FROM roles WHERE LOWER(nombre) = LOWER($1);',
      [nombre]
    );

    if (duplicado.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe un rol con ese nombre.' });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      const creado = await client.query(
        `INSERT INTO roles (nombre, descripcion)
         VALUES ($1, $2)
         RETURNING id, nombre, descripcion;`,
        [nombre, descripcion]
      );

      for (const permiso of permisos) {
        await client.query(
          `INSERT INTO rol_permisos (role_id, permiso_clave)
           VALUES ($1, $2);`,
          [creado.rows[0].id, permiso]
        );
      }

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Rol creado correctamente',
        data: {
          ...creado.rows[0],
          protegido: false,
          permisos,
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'createRole');
  }
};

const updateRole = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarIdNumerico(req.params.id, 'Rol');
    const actual = await obtenerRol(id);

    if (!actual) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    if (String(actual.nombre || '').toUpperCase() === 'ADMINISTRADOR') {
      throw errorValidacion('El rol ADMINISTRADOR es del sistema y no se puede modificar.');
    }

    const nombre = validarTexto(body.nombre, { campo: 'El nombre del rol', max: 50, min: 2 });
    const descripcion = validarTextoOpcional(body.descripcion, {
      campo: 'La descripción del rol',
      max: 300,
    });

    if (nombre.toUpperCase() === 'ADMINISTRADOR') {
      throw errorValidacion('El nombre ADMINISTRADOR está reservado para el rol del sistema.');
    }

    const permisos = await normalizarPermisos(body.permisos);

    const duplicado = await pool.query(
      'SELECT id FROM roles WHERE LOWER(nombre) = LOWER($1) AND id <> $2;',
      [nombre, id]
    );

    if (duplicado.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe otro rol con ese nombre.' });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE roles
         SET nombre = $1, descripcion = $2
         WHERE id = $3;`,
        [nombre, descripcion, id]
      );
      await client.query('DELETE FROM rol_permisos WHERE role_id = $1;', [id]);

      for (const permiso of permisos) {
        await client.query(
          `INSERT INTO rol_permisos (role_id, permiso_clave)
           VALUES ($1, $2);`,
          [id, permiso]
        );
      }

      await client.query('COMMIT');

      return res.json({
        message: 'Rol actualizado correctamente',
        data: {
          id,
          nombre,
          descripcion,
          protegido: false,
          permisos,
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'updateRole');
  }
};

const deleteRole = async (req, res) => {
  try {
    const id = validarIdNumerico(req.params.id, 'Rol');
    const actual = await obtenerRol(id);

    if (!actual) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    if (String(actual.nombre || '').toUpperCase() === 'ADMINISTRADOR') {
      throw errorValidacion('El rol ADMINISTRADOR es del sistema y no se puede eliminar.');
    }

    const usuarios = await pool.query(
      'SELECT COUNT(*)::int AS total FROM usuarios WHERE role_id = $1;',
      [id]
    );

    if (usuarios.rows[0].total > 0) {
      return res.status(400).json({
        error: 'No se puede eliminar un rol que tiene usuarios asignados.',
      });
    }

    await pool.query('DELETE FROM roles WHERE id = $1;', [id]);

    return res.json({ message: 'Rol eliminado correctamente' });
  } catch (error) {
    return responderError(res, error, 'deleteRole');
  }
};

module.exports = {
  getRoles,
  getPermisos,
  createRole,
  updateRole,
  deleteRole,
};
