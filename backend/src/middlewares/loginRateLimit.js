/**
 * Limitador en memoria para intentos de inicio de sesión.
 * Cuenta fallos por IP + correo dentro de una ventana de 15 minutos.
 * Para despliegues con varias instancias o reinicios frecuentes, sustituir por
 * un almacén compartido (Redis/PostgreSQL) o un servicio de rate limiting.
 */
const VENTANA_MS = 15 * 60 * 1000;
const MAX_FALLOS = 10;
const intentos = new Map();

const claveDe = (req) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${req.ip || 'desconocida'}|${email}`;
};

const limpiarExpirados = (ahora) => {
  if (intentos.size < 1000) {
    return;
  }

  for (const [clave, registro] of intentos) {
    if (registro.primeroEn <= ahora - VENTANA_MS) {
      intentos.delete(clave);
    }
  }
};

const loginRateLimit = (req, res, next) => {
  const ahora = Date.now();
  limpiarExpirados(ahora);

  const clave = claveDe(req);
  const registro = intentos.get(clave);

  if (registro && registro.primeroEn > ahora - VENTANA_MS && registro.fallos >= MAX_FALLOS) {
    const espera = Math.ceil((registro.primeroEn + VENTANA_MS - ahora) / 1000);
    res.set('Retry-After', String(espera));
    return res.status(429).json({
      error: 'Demasiados intentos de inicio de sesión. Inténtalo más tarde.',
    });
  }

  if (registro && registro.primeroEn <= ahora - VENTANA_MS) {
    intentos.delete(clave);
  }

  req.loginRateLimitKey = clave;
  return next();
};

const registrarIntentoFallido = (clave) => {
  if (!clave) {
    return;
  }

  const ahora = Date.now();
  const registro = intentos.get(clave);

  if (!registro || registro.primeroEn <= ahora - VENTANA_MS) {
    intentos.set(clave, { fallos: 1, primeroEn: ahora });
    return;
  }

  registro.fallos += 1;
};

const limpiarIntentos = (clave) => {
  if (clave) {
    intentos.delete(clave);
  }
};

module.exports = {
  loginRateLimit,
  registrarIntentoFallido,
  limpiarIntentos,
};
