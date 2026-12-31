const errorValidacion = (mensaje) => {
  const error = new Error(mensaje);
  error.status = 400;
  return error;
};

/**
 * Valida un texto obligatorio y lo devuelve recortado.
 */
const validarTexto = (valor, { campo = 'campo', max = 100, min = 1 } = {}) => {
  if (typeof valor !== 'string') {
    throw errorValidacion(`${campo} es obligatorio.`);
  }

  const texto = valor.trim();

  if (texto.length < min || texto.length > max) {
    throw errorValidacion(`${campo} debe tener entre ${min} y ${max} caracteres.`);
  }

  return texto;
};

/**
 * Valida un texto opcional. Vacío, null o undefined se convierten en null.
 */
const validarTextoOpcional = (valor, { campo = 'campo', max = 100 } = {}) => {
  if (valor === undefined || valor === null || valor === '') {
    return null;
  }

  if (typeof valor !== 'string') {
    throw errorValidacion(`${campo} es inválido.`);
  }

  const texto = valor.trim();

  if (texto.length > max) {
    throw errorValidacion(`${campo} no puede superar ${max} caracteres.`);
  }

  return texto || null;
};

/**
 * Valida un número. Si `opcional` es verdadero, un valor vacío devuelve `defecto`.
 */
const validarNumero = (
  valor,
  {
    campo = 'valor',
    min = 0,
    max = 1_000_000_000_000,
    entero = false,
    opcional = false,
    defecto = 0,
  } = {}
) => {
  if (opcional && (valor === undefined || valor === null || valor === '')) {
    return defecto;
  }

  if (valor === undefined || valor === null || valor === '') {
    throw errorValidacion(`${campo} es obligatorio.`);
  }

  const numero = Number(valor);

  if (
    !Number.isFinite(numero) ||
    numero < min ||
    numero > max ||
    (entero && !Number.isInteger(numero))
  ) {
    throw errorValidacion(`${campo} no es un número válido.`);
  }

  return numero;
};

const validarTipoVinculacion = (valor, { campo = 'El tipo de vinculación' } = {}) => {
  if (typeof valor !== 'string') {
    throw errorValidacion(`${campo} es obligatorio.`);
  }

  const tipo = valor.trim().toLowerCase();

  if (!['directo', 'honorarios', 'administrativo'].includes(tipo)) {
    throw errorValidacion(`${campo} debe ser "directo", "honorarios" o "administrativo".`);
  }

  return tipo;
};

const validarIdNumerico = (valor, campo = 'id') => {
  const numero = Number(valor);

  if (!Number.isInteger(numero) || numero <= 0) {
    throw errorValidacion(`${campo} inválido.`);
  }

  return numero;
};

/**
 * Acepta una fecha ISO (YYYY-MM-DD) o null/vacío.
 */
const validarFechaOpcional = (valor, campo = 'fecha') => {
  if (valor === undefined || valor === null || valor === '') {
    return null;
  }

  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw errorValidacion(`${campo} inválida. Usa el formato YYYY-MM-DD.`);
  }

  const fecha = new Date(`${valor}T00:00:00Z`);

  if (Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== valor) {
    throw errorValidacion(`${campo} inválida. Usa el formato YYYY-MM-DD.`);
  }

  return valor;
};

module.exports = {
  errorValidacion,
  validarTexto,
  validarTextoOpcional,
  validarNumero,
  validarTipoVinculacion,
  validarIdNumerico,
  validarFechaOpcional,
};
