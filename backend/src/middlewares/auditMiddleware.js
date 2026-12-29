const pool = require('../config/db');

const METODOS_AUDITABLES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const sanitizar = (valor) => {
  if (valor === null || valor === undefined) {
    return valor;
  }

  if (Array.isArray(valor)) {
    return valor.map(sanitizar);
  }

  if (typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).map(([clave, contenido]) => {
        const claveNormalizada = clave.toLowerCase();

        if (
          claveNormalizada.includes('password') ||
          ['actual', 'nueva', 'clave', 'contrasena', 'contraseña'].includes(claveNormalizada)
        ) {
          return [clave, '[redactado]'];
        }

        return [clave, sanitizar(contenido)];
      })
    );
  }

  return valor;
};

const entidadDeRuta = (url) => {
  const segmentos = String(url).split('?')[0].split('/').filter(Boolean);
  return segmentos[2] || segmentos[1] || 'desconocida';
};

const idDeSolicitud = (req) => {
  const candidato =
    req.params?.id ??
    req.params?.sedeId ??
    req.params?.examenId ??
    req.params?.convenioId ??
    req.body?.id ??
    req.body?.convenio_id ??
    null;

  return candidato === null || candidato === undefined ? null : String(candidato);
};

/**
 * Registra en `auditoria` cualquier mutación exitosa de la API (2xx/3xx).
 * El registro se inserta al terminar la respuesta para no bloquear al cliente.
 * No se auditan lecturas.
 */
const auditarMutaciones = (req, res, next) => {
  if (!METODOS_AUDITABLES.has(req.method)) {
    return next();
  }

  res.on('finish', () => {
    if (res.statusCode >= 400 || !req.usuario) {
      return;
    }

    const detalles = sanitizar({
      params: req.params || {},
      query: req.query || {},
      body: req.body || {},
    });

    pool
      .query(
        `INSERT INTO auditoria (
           usuario_id, usuario_email, accion, entidad, entidad_id, ruta, estado, detalles
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
        [
          req.usuario.id,
          req.usuario.email || null,
          req.method,
          entidadDeRuta(req.originalUrl),
          idDeSolicitud(req),
          String(req.originalUrl).split('?')[0],
          res.statusCode,
          JSON.stringify(detalles),
        ]
      )
      .catch((error) => {
        console.error('[AUDITORÍA] No se pudo registrar el cambio:', error.message);
      });
  });

  return next();
};

module.exports = { auditarMutaciones };
