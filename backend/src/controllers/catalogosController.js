const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const {
  errorValidacion,
  validarTexto,
  validarNumero,
} = require('../utils/validators');
const {
  obtenerParametros,
  obtenerCategoriasPersonal,
  obtenerRubrosCostos,
  obtenerCategoriaPersonal,
  obtenerRubroCosto,
} = require('../services/catalogosService');

const METODOS_COSTO = ['minutos', 'fijo_examen', 'nomina_sede', 'nomina_distribuida'];
const GRUPOS_RUBRO = [
  'Personal',
  'Costos directos',
  'Infraestructura',
  'Administrativo',
  'Financiero',
  'Otros',
];

const normalizarBooleano = (valor, defecto = true) => {
  if (valor === undefined || valor === null || valor === '') return defecto;
  if (typeof valor === 'boolean') return valor;
  const texto = String(valor).trim().toLowerCase();
  if (['true', '1', 'si', 'sí'].includes(texto)) return true;
  if (['false', '0', 'no'].includes(texto)) return false;
  throw errorValidacion('El valor de activo no es válido.');
};

const normalizarId = (valor, campo, nombre) => {
  if (valor !== undefined && valor !== null && String(valor).trim() !== '') {
    const id = String(valor).trim().toLowerCase();
    if (!/^[a-z0-9_]+$/.test(id) || id.length > 50) {
      throw errorValidacion(`${campo} debe usar solo letras minúsculas, números y guion bajo (máximo 50 caracteres).`);
    }
    return id;
  }

  const base = String(nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);

  if (!base) {
    throw errorValidacion(`${campo} es obligatorio.`);
  }

  return base;
};

const leerCategoria = (body, { idObligatorio = false } = {}) => {
  const nombre = validarTexto(body.nombre, {
    campo: 'El nombre de la categoría',
    max: 100,
  });
  const metodoCosto = validarTexto(body.metodo_costo, {
    campo: 'El método de costo',
    max: 30,
  });

  if (!METODOS_COSTO.includes(metodoCosto)) {
    throw errorValidacion('El método de costo debe ser: minutos, fijo_examen, nomina_sede o nomina_distribuida.');
  }

  return {
    id: idObligatorio
      ? normalizarId(body.id, 'El ID de la categoría', nombre)
      : null,
    nombre,
    metodo_costo: metodoCosto,
    activo: normalizarBooleano(body.activo, true),
    es_sistema: normalizarBooleano(body.es_sistema, false),
    orden: validarNumero(body.orden, {
      campo: 'El orden de la categoría',
      opcional: true,
      defecto: 0,
      min: 0,
      max: 9999,
      entero: true,
    }),
  };
};

const leerRubro = (body, { idObligatorio = false } = {}) => {
  const nombre = validarTexto(body.nombre, {
    campo: 'El nombre del rubro',
    max: 100,
  });
  const grupo = validarTexto(body.grupo, {
    campo: 'El grupo del rubro',
    max: 60,
  });

  if (!GRUPOS_RUBRO.includes(grupo)) {
    throw errorValidacion(`El grupo del rubro debe ser uno de: ${GRUPOS_RUBRO.join(', ')}.`);
  }

  return {
    id: idObligatorio
      ? normalizarId(body.id, 'El ID del rubro', nombre)
      : null,
    nombre,
    grupo,
    activo: normalizarBooleano(body.activo, true),
    es_sistema: normalizarBooleano(body.es_sistema, false),
    orden: validarNumero(body.orden, {
      campo: 'El orden del rubro',
      opcional: true,
      defecto: 0,
      min: 0,
      max: 9999,
      entero: true,
    }),
  };
};

const getCategoriasPersonal = async (req, res) => {
  try {
    return res.json(await obtenerCategoriasPersonal());
  } catch (error) {
    return responderError(res, error, 'getCategoriasPersonal');
  }
};

const createCategoriaPersonal = async (req, res) => {
  try {
    const datos = leerCategoria(req.body || {}, { idObligatorio: true });
    const result = await pool.query(
      `INSERT INTO categorias_personal
         (id, nombre, metodo_costo, activo, es_sistema, orden)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, nombre, metodo_costo, activo, es_sistema, orden;`,
      [
        datos.id,
        datos.nombre,
        datos.metodo_costo,
        datos.activo,
        false,
        datos.orden,
      ]
    );

    return res.status(201).json({
      message: 'Categoría de personal creada correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createCategoriaPersonal');
  }
};

const updateCategoriaPersonal = async (req, res) => {
  const { id } = req.params;

  try {
    const actual = await obtenerCategoriaPersonal(id);
    if (!actual) {
      return res.status(404).json({ error: 'Categoría de personal no encontrada' });
    }

    const body = req.body || {};
    const nombre = validarTexto(body.nombre, {
      campo: 'El nombre de la categoría',
      max: 100,
    });
    const metodoCosto = validarTexto(body.metodo_costo ?? actual.metodo_costo, {
      campo: 'El método de costo',
      max: 30,
    });
    if (!METODOS_COSTO.includes(metodoCosto)) {
      throw errorValidacion('El método de costo debe ser: minutos, fijo_examen, nomina_sede o nomina_distribuida.');
    }

    if (metodoCosto !== actual.metodo_costo) {
      const uso = await pool.query(
        'SELECT COUNT(*)::int AS n FROM personal_cargos WHERE categoria_id = $1;',
        [id]
      );
      if (uso.rows[0].n > 0) {
        throw errorValidacion(
          'No puedes cambiar el método de costo de una categoría que tiene personal asignado.'
        );
      }
    }

    const activo = normalizarBooleano(body.activo, actual.activo);
    const orden = validarNumero(body.orden ?? actual.orden, {
      campo: 'El orden de la categoría',
      opcional: true,
      defecto: Number(actual.orden) || 0,
      min: 0,
      max: 9999,
      entero: true,
    });

    const result = await pool.query(
      `UPDATE categorias_personal
       SET nombre = $1,
           metodo_costo = $2,
           activo = $3,
           orden = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING id, nombre, metodo_costo, activo, es_sistema, orden;`,
      [nombre, metodoCosto, activo, orden, id]
    );

    return res.json({
      message: 'Categoría de personal actualizada correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateCategoriaPersonal');
  }
};

const deleteCategoriaPersonal = async (req, res) => {
  const { id } = req.params;

  try {
    const actual = await obtenerCategoriaPersonal(id);
    if (!actual) {
      return res.status(404).json({ error: 'Categoría de personal no encontrada' });
    }
    if (actual.es_sistema) {
      return res.status(400).json({
        error: 'Las categorías del sistema no se pueden eliminar; puedes desactivarlas.',
      });
    }

    const uso = await pool.query(
      'SELECT COUNT(*)::int AS n FROM personal_cargos WHERE categoria_id = $1;',
      [id]
    );
    if (uso.rows[0].n > 0) {
      return res.status(400).json({
        error: 'No se puede eliminar una categoría que tiene personal asignado.',
      });
    }

    await pool.query('DELETE FROM categorias_personal WHERE id = $1;', [id]);
    return res.json({ message: 'Categoría de personal eliminada correctamente' });
  } catch (error) {
    return responderError(res, error, 'deleteCategoriaPersonal');
  }
};

const getRubrosCostos = async (req, res) => {
  try {
    return res.json(await obtenerRubrosCostos());
  } catch (error) {
    return responderError(res, error, 'getRubrosCostos');
  }
};

const createRubroCosto = async (req, res) => {
  try {
    const datos = leerRubro(req.body || {}, { idObligatorio: true });
    const result = await pool.query(
      `INSERT INTO rubros_costos
         (id, nombre, grupo, activo, es_sistema, orden)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, nombre, grupo, activo, es_sistema, orden;`,
      [
        datos.id,
        datos.nombre,
        datos.grupo,
        datos.activo,
        false,
        datos.orden,
      ]
    );

    return res.status(201).json({
      message: 'Rubro de costo creado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createRubroCosto');
  }
};

const updateRubroCosto = async (req, res) => {
  const { id } = req.params;

  try {
    const actual = await obtenerRubroCosto(id);
    if (!actual) {
      return res.status(404).json({ error: 'Rubro de costo no encontrado' });
    }

    const body = req.body || {};
    const nombre = validarTexto(body.nombre, {
      campo: 'El nombre del rubro',
      max: 100,
    });
    const grupo = validarTexto(body.grupo ?? actual.grupo, {
      campo: 'El grupo del rubro',
      max: 60,
    });
    if (!GRUPOS_RUBRO.includes(grupo)) {
      throw errorValidacion(`El grupo del rubro debe ser uno de: ${GRUPOS_RUBRO.join(', ')}.`);
    }

    const activo = normalizarBooleano(body.activo, actual.activo);
    const orden = validarNumero(body.orden ?? actual.orden, {
      campo: 'El orden del rubro',
      opcional: true,
      defecto: Number(actual.orden) || 0,
      min: 0,
      max: 9999,
      entero: true,
    });

    const result = await pool.query(
      `UPDATE rubros_costos
       SET nombre = $1,
           grupo = $2,
           activo = $3,
           orden = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING id, nombre, grupo, activo, es_sistema, orden;`,
      [nombre, grupo, activo, orden, id]
    );

    return res.json({
      message: 'Rubro de costo actualizado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateRubroCosto');
  }
};

const deleteRubroCosto = async (req, res) => {
  const { id } = req.params;

  try {
    const actual = await obtenerRubroCosto(id);
    if (!actual) {
      return res.status(404).json({ error: 'Rubro de costo no encontrado' });
    }
    if (actual.es_sistema) {
      return res.status(400).json({
        error: 'Los rubros del sistema no se pueden eliminar; puedes cambiar su nombre o desactivarlos.',
      });
    }

    const uso = await pool.query(
      'SELECT COUNT(*)::int AS n FROM sedes_costos_adicionales WHERE rubro_id = $1;',
      [id]
    );
    if (uso.rows[0].n > 0) {
      return res.status(400).json({
        error: 'No se puede eliminar un rubro que está asignado a costos adicionales.',
      });
    }

    await pool.query('DELETE FROM rubros_costos WHERE id = $1;', [id]);
    return res.json({ message: 'Rubro de costo eliminado correctamente' });
  } catch (error) {
    return responderError(res, error, 'deleteRubroCosto');
  }
};

const getParametros = async (req, res) => {
  try {
    return res.json(await obtenerParametros());
  } catch (error) {
    return responderError(res, error, 'getParametros');
  }
};

const updateParametro = async (req, res) => {
  const { clave } = req.params;

  try {
    let valor;
    let descripcion;

    if (clave === 'horas_mes_directos') {
      const horas = validarNumero(req.body?.valor, {
        campo: 'Las horas mensuales de personal directo',
        min: 1,
        max: 744,
        entero: true,
      });
      valor = String(horas);
      descripcion = 'Horas mensuales usadas para calcular el costo por minuto del personal directo.';
    } else if (clave === 'provisiones_pct_default') {
      const provisiones = validarNumero(req.body?.valor, {
        campo: 'El porcentaje de provisiones por defecto',
        min: 0,
        max: 100,
      });
      valor = String(provisiones);
      descripcion = 'Porcentaje de provisiones aplicado por defecto a nuevos cargos directos y administrativos.';
    } else if (clave === 'sede_inicial') {
      const sedeId = validarTexto(req.body?.valor, {
        campo: 'La sede inicial',
        max: 20,
      });
      const sede = await pool.query('SELECT id FROM sedes WHERE id = $1;', [sedeId]);
      if (sede.rows.length === 0) {
        throw errorValidacion('La sede inicial indicada no existe.');
      }
      valor = sedeId;
      descripcion = 'ID de la sede que se selecciona inicialmente si no hay una sede guardada en el navegador.';
    } else {
      return res.status(404).json({ error: 'Parámetro de costos no encontrado' });
    }

    const result = await pool.query(
      `INSERT INTO config_parametros (clave, valor, descripcion, actualizado_por, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       ON CONFLICT (clave)
       DO UPDATE SET
         valor = EXCLUDED.valor,
         descripcion = EXCLUDED.descripcion,
         actualizado_por = EXCLUDED.actualizado_por,
         updated_at = CURRENT_TIMESTAMP
       RETURNING clave, valor, descripcion, actualizado_por, updated_at;`,
      [clave, valor, descripcion, req.usuario.id]
    );

    return res.json({
      message: 'Parámetro de costos actualizado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateParametro');
  }
};

module.exports = {
  getCategoriasPersonal,
  createCategoriaPersonal,
  updateCategoriaPersonal,
  deleteCategoriaPersonal,
  getRubrosCostos,
  createRubroCosto,
  updateRubroCosto,
  deleteRubroCosto,
  getParametros,
  updateParametro,
};
