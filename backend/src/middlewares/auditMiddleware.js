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
    req.params?.clave ??
    req.params?.sedeId ??
    req.params?.examenId ??
    req.params?.convenioId ??
    req.body?.id ??
    req.body?.convenio_id ??
    null;

  return candidato === null || candidato === undefined ? null : String(candidato);
};

const capturarAntes = async (req) => {
  if (!['PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return null;
  }

  const path = String(req.originalUrl).split('?')[0];
  const partes = path.split('/').filter(Boolean);
  const entidad = String(partes[2] || '').toLowerCase();
  const esRoles = /\/examenes\/[^/]+\/roles\/?$/.test(path);

  if (entidad === 'sedes') {
    const id = partes[3];
    if (!id) return null;

    if (partes.includes('costos-adicionales')) {
      const costoId = partes[5];
      if (!costoId) return null;
      const result = await pool.query(
        `SELECT id, sede_id, nombre, valor_mensual
         FROM sedes_costos_adicionales
         WHERE id = $1 AND sede_id = $2;`,
        [costoId, id]
      );
      return result.rows[0] || null;
    }

    const result = await pool.query('SELECT * FROM sedes WHERE id = $1;', [id]);
    return result.rows[0] || null;
  }

  if (entidad === 'personal') {
    const id = partes[3];
    if (!id) return null;
    const result = await pool.query('SELECT * FROM personal_cargos WHERE id = $1;', [id]);
    return result.rows[0] || null;
  }

  if (entidad === 'examenes') {
    const id = partes[3];
    if (!id) return null;

    if (esRoles) {
      const result = await pool.query(
        `SELECT rol_id, minutos
         FROM examen_roles_minutos
         WHERE examen_id = $1
         ORDER BY rol_id;`,
        [id]
      );
      return { roles: result.rows };
    }

    const result = await pool.query('SELECT * FROM examenes WHERE id = $1;', [id]);
    return result.rows[0] || null;
  }

  if (entidad === 'insumos') {
    const id = partes[3];
    if (!id) return null;
    const result = await pool.query('SELECT * FROM insumos_detalle WHERE id = $1;', [id]);
    return result.rows[0] || null;
  }

  if (entidad === 'convenios' && req.method === 'PUT' && /\/tarifa\/?$/.test(path)) {
    const convenioId = req.body?.convenio_id;
    const examenId = req.body?.examen_id;

    if (convenioId === undefined || examenId === undefined) {
      return null;
    }

    const result = await pool.query(
      `SELECT *
       FROM tarifas_convenios
       WHERE convenio_id = $1 AND examen_id = $2;`,
      [convenioId, examenId]
    );
    return result.rows[0] || null;
  }

  if (entidad === 'usuarios') {
    const id = partes[3];
    if (!id) return null;
    const result = await pool.query(
      `SELECT id, nombre, email, role_id, sede_id, activo
       FROM usuarios
       WHERE id = $1;`,
      [id]
    );
    return result.rows[0] || null;
  }

  if (entidad === 'roles') {
    const id = partes[3];
    if (!id) return null;

    const [rol, permisos] = await Promise.all([
      pool.query('SELECT id, nombre, descripcion FROM roles WHERE id = $1;', [id]),
      pool.query(
        `SELECT permiso_clave
         FROM rol_permisos
         WHERE role_id = $1
         ORDER BY permiso_clave;`,
        [id]
      ),
    ]);

    if (!rol.rows[0]) return null;

    return {
      ...rol.rows[0],
      permisos: permisos.rows.map((fila) => fila.permiso_clave),
    };
  }

  if (entidad === 'formulas') {
    const clave = partes[3];
    if (!clave) return null;
    const result = await pool.query(
      'SELECT clave, expresion, actualizado_por, updated_at FROM config_formulas WHERE clave = $1;',
      [clave]
    );
    return result.rows[0] || null;
  }

  if (entidad === 'volumenes' && req.method === 'PUT') {
    const sedeId = partes[4];
    if (!sedeId) return null;

    const [sede, volumenes] = await Promise.all([
      pool.query(
        `SELECT id, nombre, volumen_mensual_esperado
         FROM sedes
         WHERE id = $1;`,
        [sedeId]
      ),
      pool.query(
        `SELECT examen_id, volumen_mes
         FROM volumenes_sede_examen
         WHERE sede_id = $1
         ORDER BY examen_id;`,
        [sedeId]
      ),
    ]);

    return {
      sede: sede.rows[0] || null,
      volumenes: volumenes.rows,
    };
  }

  return null;
};

/**
 * Registra en `auditoria` cualquier mutación exitosa de la API (2xx/3xx).
 * El registro se inserta al terminar la respuesta para no bloquear al cliente.
 * No se auditan lecturas.
 */
const auditarMutaciones = async (req, res, next) => {
  if (!METODOS_AUDITABLES.has(req.method)) {
    return next();
  }

  if (req.usuario && ['PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    try {
      res.locals.auditoriaAntes = await capturarAntes(req);
    } catch (error) {
      console.error('[AUDITORÍA] No se pudo capturar el estado anterior:', error.message);
    }
  }

  res.on('finish', () => {
    if (res.statusCode >= 400 || !req.usuario) {
      return;
    }

    const detalles = sanitizar({
      params: req.params || {},
      query: req.query || {},
      body: req.body || {},
      antes: res.locals.auditoriaAntes ?? null,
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
