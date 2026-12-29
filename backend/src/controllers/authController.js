const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { registrarIntentoFallido, limpiarIntentos } = require('../middlewares/loginRateLimit');
const { responderError } = require('../utils/httpErrors');

const esPasswordValida = (password) => {
  if (typeof password !== 'string' || password.length < 10) {
    return false;
  }

  return /[A-Za-z]/.test(password) && /\d/.test(password);
};

const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Correo y contraseña son obligatorios.' });
  }

  try {
    const result = await pool.query(
      `SELECT u.id, u.nombre, u.email, u.password_hash, u.activo, r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON r.id = u.role_id
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1;`,
      [email.trim()]
    );

    const usuario = result.rows[0];
    const passwordValida = usuario && usuario.activo && usuario.password_hash
      ? await bcrypt.compare(password, usuario.password_hash)
      : false;

    if (!usuario || !usuario.activo || !passwordValida) {
      registrarIntentoFallido(req.loginRateLimitKey);
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    limpiarIntentos(req.loginRateLimitKey);

    const token = jwt.sign({ id: usuario.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    return res.json({
      message: 'Inicio de sesión exitoso',
      token,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
      },
    });
  } catch (error) {
    return responderError(res, error, 'auth.login');
  }
};

const me = (req, res) => res.json({ usuario: req.usuario });

const cambiarPassword = async (req, res) => {
  const { actual, nueva } = req.body || {};

  if (typeof actual !== 'string' || !actual || typeof nueva !== 'string' || !nueva) {
    return res.status(400).json({ error: 'La contraseña actual y la nueva son obligatorias.' });
  }

  if (!esPasswordValida(nueva)) {
    return res.status(400).json({
      error: 'La nueva contraseña debe tener al menos 10 caracteres, con letras y números.',
    });
  }

  if (actual === nueva) {
    return res.status(400).json({ error: 'La nueva contraseña debe ser diferente de la actual.' });
  }

  try {
    const result = await pool.query(
      'SELECT password_hash FROM usuarios WHERE id = $1;',
      [req.usuario.id]
    );

    const usuario = result.rows[0];

    if (!usuario || !(await bcrypt.compare(actual, usuario.password_hash))) {
      return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    }

    const nuevoHash = await bcrypt.hash(nueva, 12);
    await pool.query('UPDATE usuarios SET password_hash = $1 WHERE id = $2;', [
      nuevoHash,
      req.usuario.id,
    ]);

    return res.json({ message: 'Contraseña actualizada correctamente.' });
  } catch (error) {
    return responderError(res, error, 'auth.cambiarPassword');
  }
};

module.exports = { login, me, cambiarPassword };
