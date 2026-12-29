const jwt = require('jsonwebtoken');
const pool = require('../config/db');

/**
 * Verifica el JWT y carga el usuario actual desde la base de datos.
 * Así el rol y el estado `activo` siempre son los vigentes, no los del token.
 */
const verificarToken = async (req, res, next) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return res.status(500).json({ error: 'Configuración del servidor incompleta' });
  }

  const authHeader = req.headers.authorization || '';
  const [esquema, token] = authHeader.split(' ');

  if (esquema !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Acceso denegado: sesión no válida' });
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    const id = Number(decoded?.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }

    const result = await pool.query(
      `SELECT u.id, u.nombre, u.email, u.activo, u.sede_id, r.nombre AS rol
       FROM usuarios u
       LEFT JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1;`,
      [id]
    );

    const usuario = result.rows[0];

    if (!usuario || !usuario.activo || !usuario.rol) {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }

    req.usuario = {
      id: usuario.id,
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      sedeId: usuario.sede_id,
    };

    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }

    return next(error);
  }
};

const verificarRol = (rolesPermitidos) => (req, res, next) => {
  if (!req.usuario || !req.usuario.rol || !rolesPermitidos.includes(req.usuario.rol)) {
    return res.status(403).json({ error: 'No tienes permisos para realizar esta operación' });
  }

  return next();
};

module.exports = { verificarToken, verificarRol };
