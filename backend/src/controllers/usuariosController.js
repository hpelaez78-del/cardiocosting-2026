const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { responderError } = require('../utils/httpErrors');
const {
  errorValidacion,
  validarTexto,
  validarTextoOpcional,
  validarIdNumerico,
} = require('../utils/validators');
const { MENSAJE_PASSWORD, esPasswordValida } = require('../utils/passwordPolicy');

const SELECT_USUARIO = `
  u.id,
  u.nombre,
  u.email,
  u.activo,
  u.role_id,
  r.nombre AS rol,
  u.sede_id,
  s.nombre AS sede,
  u.created_at
`;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validarEmail = (valor) => {
  const email = validarTexto(valor, { campo: 'El correo electrónico', max: 100 });
  if (!EMAIL_REGEX.test(email)) {
    throw errorValidacion('El correo electrónico no es válido.');
  }
  return email;
};

const parseBoolean = (valor, defecto) => {
  if (valor === undefined) return defecto;
  if (typeof valor === 'boolean') return valor;
  if (valor === 'true' || valor === '1' || valor === 1) return true;
  if (valor === 'false' || valor === '0' || valor === 0) return false;
  throw errorValidacion('El estado activo debe ser verdadero o falso.');
};

const obtenerUsuario = async (id) => {
  const result = await pool.query(
    `SELECT ${SELECT_USUARIO}
     FROM usuarios u
     LEFT JOIN roles r ON r.id = u.role_id
     LEFT JOIN sedes s ON s.id = u.sede_id
     WHERE u.id = $1;`,
    [id]
  );

  return result.rows[0] || null;
};

const contarAdminsActivos = async () => {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM usuarios u
     JOIN roles r ON r.id = u.role_id
     WHERE r.nombre = 'ADMINISTRADOR' AND u.activo = TRUE;`
  );

  return result.rows[0]?.total || 0;
};

const obtenerRol = async (roleId) => {
  const result = await pool.query('SELECT id, nombre FROM roles WHERE id = $1;', [roleId]);
  return result.rows[0] || null;
};

const getUsuarios = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${SELECT_USUARIO}
       FROM usuarios u
       LEFT JOIN roles r ON r.id = u.role_id
       LEFT JOIN sedes s ON s.id = u.sede_id
       ORDER BY u.id ASC;`
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getUsuarios');
  }
};

const createUsuario = async (req, res) => {
  const body = req.body || {};

  try {
    const nombre = validarTexto(body.nombre, { campo: 'El nombre', max: 100, min: 2 });
    const email = validarEmail(body.email);
    const password = body.password;

    if (!esPasswordValida(password)) {
      throw errorValidacion(MENSAJE_PASSWORD);
    }

    const roleId = validarIdNumerico(body.role_id, 'Rol');
    const sedeId = validarTextoOpcional(body.sede_id, { campo: 'La sede', max: 20 });
    const activo = parseBoolean(body.activo, true);

    const rol = await obtenerRol(roleId);
    if (!rol) {
      throw errorValidacion('El rol indicado no existe.');
    }

    if (sedeId) {
      const sede = await pool.query('SELECT id FROM sedes WHERE id = $1;', [sedeId]);
      if (sede.rows.length === 0) {
        throw errorValidacion('La sede indicada no existe.');
      }
    }

    const duplicado = await pool.query(
      'SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1);',
      [email]
    );

    if (duplicado.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe un usuario con ese correo electrónico.' });
    }

    const hash = await bcrypt.hash(password, 12);
    const insert = await pool.query(
      `INSERT INTO usuarios (nombre, email, password_hash, role_id, sede_id, activo)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id;`,
      [nombre, email, hash, roleId, sedeId, activo]
    );

    const usuario = await obtenerUsuario(insert.rows[0].id);

    return res.status(201).json({
      message: 'Usuario creado correctamente',
      data: usuario,
    });
  } catch (error) {
    return responderError(res, error, 'createUsuario');
  }
};

const updateUsuario = async (req, res) => {
  const id = Number(req.params.id);
  const body = req.body || {};

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw errorValidacion('Usuario inválido.');
    }

    const actual = await obtenerUsuario(id);

    if (!actual) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const nombre = body.nombre === undefined
      ? actual.nombre
      : validarTexto(body.nombre, { campo: 'El nombre', max: 100, min: 2 });
    const email = body.email === undefined ? actual.email : validarEmail(body.email);
    const roleId = body.role_id === undefined
      ? actual.role_id
      : validarIdNumerico(body.role_id, 'Rol');
    const sedeId = Object.prototype.hasOwnProperty.call(body, 'sede_id')
      ? validarTextoOpcional(body.sede_id, { campo: 'La sede', max: 20 })
      : actual.sede_id;
    const activo = parseBoolean(body.activo, Boolean(actual.activo));
    const nuevaPassword = body.password === undefined || body.password === null || body.password === ''
      ? null
      : body.password;

    if (nuevaPassword && !esPasswordValida(nuevaPassword)) {
      throw errorValidacion(MENSAJE_PASSWORD);
    }

    if (!roleId) {
      throw errorValidacion('El usuario debe tener un rol.');
    }

    const rol = await obtenerRol(roleId);
    if (!rol) {
      throw errorValidacion('El rol indicado no existe.');
    }

    if (sedeId) {
      const sede = await pool.query('SELECT id FROM sedes WHERE id = $1;', [sedeId]);
      if (sede.rows.length === 0) {
        throw errorValidacion('La sede indicada no existe.');
      }
    }

    const duplicado = await pool.query(
      'SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1) AND id <> $2;',
      [email, id]
    );

    if (duplicado.rows.length > 0) {
      return res.status(409).json({ error: 'Ya existe otro usuario con ese correo electrónico.' });
    }

    if (id === req.usuario.id) {
      if (!activo) {
        throw errorValidacion('No puedes desactivar tu propia cuenta.');
      }

      if (roleId !== actual.role_id) {
        throw errorValidacion('No puedes cambiar tu propio rol.');
      }
    }

    const eraAdminActivo = actual.rol === 'ADMINISTRADOR' && Boolean(actual.activo);
    const seraAdminActivo = rol.nombre === 'ADMINISTRADOR' && activo;

    if (eraAdminActivo && !seraAdminActivo) {
      const totalAdmins = await contarAdminsActivos();
      if (totalAdmins <= 1) {
        throw errorValidacion('Debe quedar al menos un administrador activo.');
      }
    }

    const hash = nuevaPassword ? await bcrypt.hash(nuevaPassword, 12) : null;

    await pool.query(
      `UPDATE usuarios
       SET nombre = $1,
           email = $2,
           role_id = $3,
           sede_id = $4,
           activo = $5,
           password_hash = COALESCE($6, password_hash)
       WHERE id = $7;`,
      [nombre, email, roleId, sedeId, activo, hash, id]
    );

    const usuario = await obtenerUsuario(id);

    return res.json({
      message: 'Usuario actualizado correctamente',
      data: usuario,
    });
  } catch (error) {
    return responderError(res, error, 'updateUsuario');
  }
};

const deleteUsuario = async (req, res) => {
  const id = Number(req.params.id);

  try {
    if (!Number.isInteger(id) || id <= 0) {
      throw errorValidacion('Usuario inválido.');
    }

    if (id === req.usuario.id) {
      return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta.' });
    }

    const actual = await obtenerUsuario(id);

    if (!actual) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    if (actual.rol === 'ADMINISTRADOR' && actual.activo) {
      const totalAdmins = await contarAdminsActivos();
      if (totalAdmins <= 1) {
        return res.status(400).json({ error: 'Debe quedar al menos un administrador activo.' });
      }
    }

    await pool.query('UPDATE usuarios SET activo = FALSE WHERE id = $1;', [id]);
    const usuario = await obtenerUsuario(id);

    return res.json({
      message: 'Usuario desactivado correctamente',
      data: usuario,
    });
  } catch (error) {
    return responderError(res, error, 'deleteUsuario');
  }
};

module.exports = {
  getUsuarios,
  createUsuario,
  updateUsuario,
  deleteUsuario,
};
