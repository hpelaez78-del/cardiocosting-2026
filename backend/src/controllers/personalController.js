const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero, errorValidacion } = require('../utils/validators');
const { obtenerFormulas } = require('../services/formulaService');
const { calcularCostoMinuto } = require('../services/costEngine');
const {
  obtenerHorasMesDirectos,
  obtenerProvisionesPctDefault,
  obtenerCategoriaPersonal,
} = require('../services/catalogosService');
const { obtenerDistribucionPersonalPorSede } = require('../services/personalDistribucionService');

const SELECT_ROL = `
  p.id,
  p.cargo AS nombre,
  p.cargo,
  p.sueldo_base,
  p.porcentaje_provisiones AS prov_pct,
  p.horas_mes,
  p.categoria_id,
  c.nombre AS categoria_nombre,
  c.metodo_costo,
  p.sede_id,
  s.nombre AS sede_nombre,
  p.tipo_vinculacion,
  COALESCE((
    SELECT json_agg(
      json_build_object('id', ps.sede_id, 'nombre', ps_sede.nombre)
      ORDER BY ps_sede.nombre
    )
    FROM personal_cargos_sedes ps
    JOIN sedes ps_sede ON ps_sede.id = ps.sede_id
    WHERE ps.rol_id = p.id
  ), '[]'::json) AS sedes
`;

const FROM_ROL = `
  personal_cargos p
  JOIN categorias_personal c ON c.id = p.categoria_id
  LEFT JOIN sedes s ON s.id = p.sede_id
`;

const TIPO_VINCULACION_POR_METODO = {
  minutos: 'directo',
  fijo_examen: 'honorarios',
  nomina_sede: 'administrativo',
  nomina_distribuida: 'administrativo',
};

const esMetodoAdministrativo = (metodo) =>
  metodo === 'nomina_sede' || metodo === 'nomina_distribuida';

const agregarCostos = (roles, formulas, horasDirectos) =>
  roles.map((rol) => {
    const metodo = String(rol.metodo_costo || '').toLowerCase();
    const sueldo = Number(rol.sueldo_base) || 0;
    const prov = Number(rol.prov_pct) || 0;
    const costoMensual = sueldo * (1 + prov / 100);

    if (metodo === 'fijo_examen') {
      return {
        ...rol,
        costo_minuto: null,
        costo_hora: null,
        costo_mensual: null,
      };
    }

    if (esMetodoAdministrativo(metodo)) {
      return {
        ...rol,
        costo_minuto: null,
        costo_hora: null,
        costo_mensual: costoMensual,
      };
    }

    const costoMinuto = calcularCostoMinuto(
      sueldo,
      prov,
      horasDirectos,
      formulas
    );

    return {
      ...rol,
      costo_minuto: costoMinuto,
      costo_hora: costoMinuto * 60,
      costo_mensual: costoMensual,
    };
  });

const leerCategoria = async (categoriaId, { permitirInactiva = false } = {}) => {
  const id = validarTexto(categoriaId, {
    campo: 'La categoría de personal',
    max: 50,
  });
  const categoria = await obtenerCategoriaPersonal(id);

  if (!categoria) {
    throw errorValidacion('La categoría de personal indicada no existe.');
  }
  if (!permitirInactiva && !categoria.activo) {
    throw errorValidacion('La categoría de personal indicada está inactiva.');
  }

  return categoria;
};

const validarSede = async (sedeId) => {
  const id = validarTexto(sedeId, {
    campo: 'La sede del personal administrativo',
    max: 20,
  });
  const result = await pool.query('SELECT id FROM sedes WHERE id = $1;', [id]);

  if (result.rows.length === 0) {
    throw errorValidacion('La sede indicada no existe.');
  }

  return id;
};

const leerSedesAsignadas = async (client, valor, { requeridas = false } = {}) => {
  if (valor === undefined || valor === null) {
    if (requeridas) {
      throw errorValidacion('Debes asignar al menos una sede al cargo.');
    }
    return null;
  }

  if (!Array.isArray(valor)) {
    throw errorValidacion('Las sedes asignadas deben ser una lista.');
  }

  const ids = [...new Set(
    valor
      .map((sedeId) => String(sedeId ?? '').trim())
      .filter(Boolean)
  )];

  if (requeridas && ids.length === 0) {
    throw errorValidacion('Debes asignar al menos una sede al cargo.');
  }

  if (ids.length > 0) {
    const result = await client.query(
      'SELECT id FROM sedes WHERE id = ANY($1::text[]);',
      [ids]
    );
    if (result.rows.length !== ids.length) {
      throw errorValidacion('Alguna de las sedes indicadas no existe.');
    }
  }

  return ids;
};

const reemplazarSedesRol = async (client, rolId, sedeIds) => {
  await client.query('DELETE FROM personal_cargos_sedes WHERE rol_id = $1;', [rolId]);

  for (const sedeId of sedeIds) {
    await client.query(
      `INSERT INTO personal_cargos_sedes (rol_id, sede_id)
       VALUES ($1, $2)
       ON CONFLICT (rol_id, sede_id) DO NOTHING;`,
      [rolId, sedeId]
    );
  }
};

const createPersonal = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarTexto(body.id, { campo: 'El ID del rol', max: 50 });
    const cargo = validarTexto(body.cargo, { campo: 'El nombre del cargo', max: 100 });
    const categoria = await leerCategoria(body.categoria_id);
    const metodo = categoria.metodo_costo;
    const esFijo = metodo === 'fijo_examen';
    const esAdminAsignado = metodo === 'nomina_sede';
    const provDefault = esFijo ? 0 : await obtenerProvisionesPctDefault();

    const sueldoBase = esFijo
      ? 0
      : validarNumero(body.sueldo_base, {
          campo: 'El sueldo base',
          opcional: true,
          defecto: 0,
        });
    const provPct = esFijo
      ? 0
      : validarNumero(body.prov_pct, {
          campo: 'El porcentaje de provisiones',
          opcional: true,
          defecto: provDefault,
          max: 100,
        });
    const sedeId = esAdminAsignado ? await validarSede(body.sede_id) : null;
    const horasDirectos = await obtenerHorasMesDirectos();
    const horasMes = metodo === 'minutos' ? horasDirectos : 0;
    const requiereSedes = metodo === 'minutos' || metodo === 'fijo_examen';
    const sedesAsignadas = await leerSedesAsignadas(pool, body.sedes, {
      requeridas: requiereSedes,
    });

    const client = await pool.connect();
    let result;

    try {
      await client.query('BEGIN');

      result = await client.query(
        `INSERT INTO personal_cargos (
           id, cargo, categoria_id, sede_id, sueldo_base,
           porcentaje_provisiones, horas_mes, tipo_vinculacion
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id;`,
        [
          id,
          cargo,
          categoria.id,
          sedeId,
          sueldoBase,
          provPct,
          horasMes,
          TIPO_VINCULACION_POR_METODO[metodo],
        ]
      );

      if (sedesAsignadas?.length) {
        await reemplazarSedesRol(client, id, sedesAsignadas);
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const formulas = await obtenerFormulas();
    const rolRes = await pool.query(
      `SELECT ${SELECT_ROL} FROM ${FROM_ROL} WHERE p.id = $1;`,
      [result.rows[0].id]
    );
    const rol = agregarCostos(rolRes.rows, formulas, horasDirectos)[0];

    return res.status(201).json({
      message: 'Rol creado correctamente',
      data: rol,
    });
  } catch (error) {
    return responderError(res, error, 'createPersonal');
  }
};

const getPersonal = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${SELECT_ROL}
       FROM ${FROM_ROL}
       ORDER BY p.id ASC;`
    );
    const formulas = await obtenerFormulas();
    const horasDirectos = await obtenerHorasMesDirectos();

    return res.json(agregarCostos(result.rows, formulas, horasDirectos));
  } catch (error) {
    return responderError(res, error, 'getPersonal');
  }
};

const getDistribucionPersonalSede = async (req, res) => {
  const { id } = req.params;

  try {
    const distribucion = await obtenerDistribucionPersonalPorSede(pool, id);

    if (!distribucion) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    return res.json(distribucion);
  } catch (error) {
    return responderError(res, error, 'getDistribucionPersonalSede');
  }
};

const updatePersonal = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const actualRes = await pool.query(
      `SELECT p.id, p.categoria_id, c.metodo_costo
       FROM personal_cargos p
       JOIN categorias_personal c ON c.id = p.categoria_id
       WHERE p.id = $1;`,
      [id]
    );

    if (actualRes.rows.length === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    const actual = actualRes.rows[0];
    const nuevaCategoriaId = body.categoria_id ?? actual.categoria_id;
    const mismaCategoria = String(nuevaCategoriaId) === String(actual.categoria_id);
    const categoria = await leerCategoria(nuevaCategoriaId, {
      permitirInactiva: mismaCategoria,
    });
    const metodo = categoria.metodo_costo;
    const esFijo = metodo === 'fijo_examen';
    const esAdminAsignado = metodo === 'nomina_sede';
    const provDefault = esFijo ? 0 : await obtenerProvisionesPctDefault();

    const sueldoBase = esFijo
      ? 0
      : validarNumero(body.sueldo_base, { campo: 'El sueldo base' });
    const provPct = esFijo
      ? 0
      : validarNumero(body.prov_pct, {
          campo: 'El porcentaje de provisiones',
          opcional: true,
          defecto: provDefault,
          max: 100,
        });
    const sedeId = esAdminAsignado ? await validarSede(body.sede_id) : null;
    const horasDirectos = await obtenerHorasMesDirectos();
    const horasMes = metodo === 'minutos' ? horasDirectos : 0;
    const requiereSedes = metodo === 'minutos' || metodo === 'fijo_examen';
    const sedesAsignadas = await leerSedesAsignadas(pool, body.sedes, {
      requeridas: false,
    });

    if (requiereSedes && sedesAsignadas !== null && sedesAsignadas.length === 0) {
      throw errorValidacion('Debes asignar al menos una sede al cargo.');
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      await client.query(
        `UPDATE personal_cargos
         SET categoria_id = $1,
             sede_id = $2,
             sueldo_base = $3,
             porcentaje_provisiones = $4,
             horas_mes = $5,
             tipo_vinculacion = $6
         WHERE id = $7;`,
        [
          categoria.id,
          sedeId,
          sueldoBase,
          provPct,
          horasMes,
          TIPO_VINCULACION_POR_METODO[metodo],
          id,
        ]
      );

      // Si el rol deja de costearse por minutos, sus tiempos ya no aplican.
      if (metodo !== 'minutos') {
        await client.query('DELETE FROM examen_roles_minutos WHERE rol_id = $1;', [id]);
      }

      // Si el rol deja de ser honorario, su costo fijo por examen ya no aplica.
      if (metodo !== 'fijo_examen') {
        await client.query('DELETE FROM examen_honorarios WHERE rol_id = $1;', [id]);
      }

      if (requiereSedes) {
        if (sedesAsignadas !== null) {
          await reemplazarSedesRol(client, id, sedesAsignadas);
        } else {
          const existentes = await client.query(
            'SELECT COUNT(*)::int AS n FROM personal_cargos_sedes WHERE rol_id = $1;',
            [id]
          );
          if (existentes.rows[0].n === 0) {
            throw errorValidacion('Debes asignar al menos una sede al cargo.');
          }
        }

        await client.query(
          `DELETE FROM examen_honorarios eh
           WHERE eh.rol_id = $1
             AND NOT EXISTS (
               SELECT 1
               FROM personal_cargos_sedes ps
               WHERE ps.rol_id = eh.rol_id
                 AND ps.sede_id = eh.sede_id
             );`,
          [id]
        );
      } else {
        await reemplazarSedesRol(client, id, []);
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const formulas = await obtenerFormulas();
    const rolRes = await pool.query(
      `SELECT ${SELECT_ROL} FROM ${FROM_ROL} WHERE p.id = $1;`,
      [id]
    );
    const rol = agregarCostos(rolRes.rows, formulas, horasDirectos)[0];

    return res.json({
      message: 'Rol actualizado exitosamente',
      data: rol,
    });
  } catch (error) {
    return responderError(res, error, 'updatePersonal');
  }
};

const updatePersonalSedes = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const rolRes = await pool.query(
      `SELECT p.id, p.cargo, c.metodo_costo
       FROM personal_cargos p
       JOIN categorias_personal c ON c.id = p.categoria_id
       WHERE p.id = $1;`,
      [id]
    );

    if (rolRes.rows.length === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    const metodo = String(rolRes.rows[0].metodo_costo || '').toLowerCase();
    if (!['minutos', 'fijo_examen'].includes(metodo)) {
      return res.status(400).json({
        error: 'Solo los cargos directos y de honorarios tienen asignación de sedes.',
      });
    }

    const sedesAsignadas = await leerSedesAsignadas(pool, body.sedes, {
      requeridas: true,
    });
    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await reemplazarSedesRol(client, id, sedesAsignadas);
      await client.query(
        `DELETE FROM examen_honorarios eh
         WHERE eh.rol_id = $1
           AND NOT EXISTS (
             SELECT 1
             FROM personal_cargos_sedes ps
             WHERE ps.rol_id = eh.rol_id
               AND ps.sede_id = eh.sede_id
           );`,
        [id]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    const sedesRes = await pool.query(
      `SELECT s.id, s.nombre
       FROM personal_cargos_sedes ps
       JOIN sedes s ON s.id = ps.sede_id
       WHERE ps.rol_id = $1
       ORDER BY s.nombre;`,
      [id]
    );

    return res.json({
      message: 'Sedes del cargo actualizadas correctamente',
      data: { id, sedes: sedesRes.rows },
    });
  } catch (error) {
    return responderError(res, error, 'updatePersonalSedes');
  }
};

const deletePersonal = async (req, res) => {
  const { id } = req.params;

  try {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const rolRes = await client.query(
        'SELECT id, cargo FROM personal_cargos WHERE id = $1;',
        [id]
      );

      if (rolRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Rol no encontrado' });
      }

      const asignacionesRes = await client.query(
        'SELECT COUNT(*)::int AS n FROM examen_roles_minutos WHERE rol_id = $1;',
        [id]
      );
      const honorariosRes = await client.query(
        'SELECT COUNT(*)::int AS n FROM examen_honorarios WHERE rol_id = $1;',
        [id]
      );

      // Las relaciones con exámenes se eliminan explícitamente para poder
      // informar cuántas asignaciones se retiraron.
      await client.query('DELETE FROM examen_roles_minutos WHERE rol_id = $1;', [id]);
      await client.query('DELETE FROM examen_honorarios WHERE rol_id = $1;', [id]);
      await client.query('DELETE FROM personal_cargos WHERE id = $1;', [id]);

      await client.query('COMMIT');

      return res.json({
        message: 'Rol eliminado correctamente',
        data: {
          id: rolRes.rows[0].id,
          cargo: rolRes.rows[0].cargo,
          asignacionesMinutosEliminadas: asignacionesRes.rows[0].n,
          honorariosEliminados: honorariosRes.rows[0].n,
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'deletePersonal');
  }
};

module.exports = {
  createPersonal,
  getPersonal,
  getDistribucionPersonalSede,
  updatePersonal,
  updatePersonalSedes,
  deletePersonal,
};
