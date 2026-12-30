const { errorHttp } = require('../utils/httpErrors');

/**
 * Fórmulas configurables del modelo de costos.
 * Cada definición fija las variables permitidas y una expresión por defecto.
 */
const DEFINICIONES = {
  costo_minuto: {
    clave: 'costo_minuto',
    nombre: 'Costo por minuto',
    descripcion: 'Costo de un minuto de un rol según su sueldo u honorario mensual, provisiones y horas.',
    expresion: 'sueldo_base * (1 + provisiones_pct / 100) / horas_mes / 60',
    variables: [
      { clave: 'sueldo_base', nombre: 'Sueldo u honorario mensual', descripcion: 'Valor mensual del rol: sueldo base si es directo u honorario si es por honorarios.' },
      { clave: 'provisiones_pct', nombre: 'Provisiones %', descripcion: 'Porcentaje de provisiones sobre el sueldo. Para honorarios normalmente se usa 0%.' },
      { clave: 'horas_mes', nombre: 'Horas al mes', descripcion: 'Horas laborales o de dedicación del rol al mes.' },
    ],
  },
  costo_personal: {
    clave: 'costo_personal',
    nombre: 'Costo de personal del examen',
    descripcion: 'Costo de mano de obra por examen, separado en personal directo y personal por honorarios.',
    expresion: 'costo_minutos_directos + costo_minutos_honorarios',
    variables: [
      { clave: 'costo_minutos_directos', nombre: 'Costo minutos directos', descripcion: 'Costo total de los minutos del personal directo del examen, incluyendo medico/asistencial si están clasificados como directos.' },
      { clave: 'costo_minutos_honorarios', nombre: 'Costo minutos honorarios', descripcion: 'Costo total de los minutos del personal por honorarios del examen, incluyendo medico/asistencial si están clasificados como honorarios.' },
      { clave: 'costo_minutos_medico', nombre: 'Costo minutos médico', descripcion: 'Costo de los minutos médicos base del examen.' },
      { clave: 'costo_minutos_asistencial', nombre: 'Costo minutos asistencial', descripcion: 'Costo de los minutos asistenciales base del examen.' },
      { clave: 'costo_minutos_roles_directos', nombre: 'Costo roles directos', descripcion: 'Costo de los roles adicionales clasificados como personal directo.' },
      { clave: 'costo_minutos_roles_honorarios', nombre: 'Costo roles honorarios', descripcion: 'Costo de los roles adicionales clasificados como honorarios.' },
      { clave: 'costo_minutos_roles', nombre: 'Costo roles adicionales', descripcion: 'Costo total de los roles adicionales, sin separar por tipo.' },
      { clave: 'minutos_medico', nombre: 'Minutos médico', descripcion: 'Minutos de tiempo médico por examen.' },
      { clave: 'costo_minuto_medico', nombre: 'Costo minuto médico', descripcion: 'Costo por minuto del rol medico.' },
      { clave: 'minutos_asistencial', nombre: 'Minutos asistencial', descripcion: 'Minutos de tiempo asistencial por examen.' },
      { clave: 'costo_minuto_asistencial', nombre: 'Costo minuto asistencial', descripcion: 'Costo por minuto del rol asistencial.' },
    ],
  },
  costo_insumos: {
    clave: 'costo_insumos',
    nombre: 'Costo de insumos del examen',
    descripcion: 'Costo de materiales del examen, usando detalle o costo directo.',
    expresion: 'tiene_detalle * insumos_detalle + (1 - tiene_detalle) * insumos_directos',
    variables: [
      { clave: 'tiene_detalle', nombre: 'Tiene detalle', descripcion: '1 si el examen tiene insumos detallados; 0 si no.' },
      { clave: 'insumos_detalle', nombre: 'Insumos detallados', descripcion: 'Suma de cantidad × valor unitario de los insumos del examen.' },
      { clave: 'insumos_directos', nombre: 'Insumos directos', descripcion: 'Costo de insumos directos registrado en el examen.' },
    ],
  },
  costo_fijo_unitario: {
    clave: 'costo_fijo_unitario',
    nombre: 'Costo fijo por unidad',
    descripcion: 'Parte del costo fijo mensual de la sede que se asigna a cada unidad de volumen.',
    expresion: 'costos_fijos / volumen',
    variables: [
      { clave: 'costos_fijos', nombre: 'Costos fijos de la sede', descripcion: 'Suma de los costos fijos base y adicionales de la sede.' },
      { clave: 'volumen', nombre: 'Volumen de la sede', descripcion: 'Volumen mensual de la sede.' },
    ],
  },
  costo_total: {
    clave: 'costo_total',
    nombre: 'Costo total del examen',
    descripcion: 'Costo total por examen.',
    expresion: 'costo_personal + costo_insumos + depreciacion + costo_fijo_unitario',
    variables: [
      { clave: 'costo_personal', nombre: 'Costo de personal', descripcion: 'Costo de mano de obra del examen.' },
      { clave: 'costo_insumos', nombre: 'Costo de insumos', descripcion: 'Costo de materiales del examen.' },
      { clave: 'depreciacion', nombre: 'Depreciación', descripcion: 'Depreciación de equipos del examen.' },
      { clave: 'costo_fijo_unitario', nombre: 'Costo fijo unitario', descripcion: 'Costo fijo de la sede asignado a cada unidad.' },
    ],
  },
  utilidad: {
    clave: 'utilidad',
    nombre: 'Utilidad del examen',
    descripcion: 'Diferencia entre la tarifa y el costo total.',
    expresion: 'tarifa - costo_total',
    variables: [
      { clave: 'tarifa', nombre: 'Tarifa', descripcion: 'Tarifa del convenio para el examen.' },
      { clave: 'costo_total', nombre: 'Costo total', descripcion: 'Costo total del examen.' },
    ],
  },
  margen_pct: {
    clave: 'margen_pct',
    nombre: 'Margen porcentual',
    descripcion: 'Porcentaje de utilidad sobre la tarifa.',
    expresion: 'utilidad / tarifa * 100',
    variables: [
      { clave: 'utilidad', nombre: 'Utilidad', descripcion: 'Utilidad del examen.' },
      { clave: 'tarifa', nombre: 'Tarifa', descripcion: 'Tarifa del convenio para el examen.' },
    ],
  },
};

const ORDEN_FORMULAS = [
  'costo_minuto',
  'costo_personal',
  'costo_insumos',
  'costo_fijo_unitario',
  'costo_total',
  'utilidad',
  'margen_pct',
];

const VALORES_MUESTRA = {
  sueldo_base: 5_000_000,
  provisiones_pct: 52,
  horas_mes: 160,
  minutos_medico: 30,
  minutos_asistencial: 20,
  costo_minuto_medico: 1_000,
  costo_minuto_asistencial: 500,
  costo_minutos_roles: 50_000,
  costo_minutos_directos: 70_000,
  costo_minutos_honorarios: 20_000,
  costo_minutos_medico: 30_000,
  costo_minutos_asistencial: 10_000,
  costo_minutos_roles_directos: 30_000,
  costo_minutos_roles_honorarios: 20_000,
  tiene_detalle: 1,
  insumos_detalle: 10_000,
  insumos_directos: 8_000,
  costos_fijos: 1_000_000,
  volumen: 100,
  costo_personal: 90_000,
  costo_insumos: 10_000,
  depreciacion: 5_000,
  costo_fijo_unitario: 10_000,
  tarifa: 200_000,
  utilidad: 85_000,
};

const FUNCIONES = {
  min: { aridad: [1, Infinity], fn: (...valores) => Math.min(...valores) },
  max: { aridad: [1, Infinity], fn: (...valores) => Math.max(...valores) },
  abs: { aridad: [1, 1], fn: (valor) => Math.abs(valor) },
  floor: { aridad: [1, 1], fn: (valor) => Math.floor(valor) },
  ceil: { aridad: [1, 1], fn: (valor) => Math.ceil(valor) },
  round: {
    aridad: [1, 2],
    fn: (valor, decimales = 0) => {
      const factor = 10 ** Math.trunc(decimales);
      return Math.round(valor * factor) / factor;
    },
  },
};

const errorFormula = (mensaje) => errorHttp(`Fórmula inválida: ${mensaje}`, 400);

const tokenizar = (expresion) => {
  const tokens = [];
  let posicion = 0;

  while (posicion < expresion.length) {
    const caracter = expresion[posicion];

    if (/\s/.test(caracter)) {
      posicion += 1;
      continue;
    }

    const resto = expresion.slice(posicion);

    const numero = resto.match(/^(?:\d+\.?\d*|\.\d+)/);
    if (numero) {
      tokens.push({ tipo: 'numero', valor: Number(numero[0]) });
      posicion += numero[0].length;
      continue;
    }

    const identificador = resto.match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identificador) {
      tokens.push({ tipo: 'identificador', valor: identificador[0] });
      posicion += identificador[0].length;
      continue;
    }

    if ('+-*/^%'.includes(caracter)) {
      tokens.push({ tipo: 'operador', valor: caracter });
      posicion += 1;
      continue;
    }

    if (caracter === '(') {
      tokens.push({ tipo: 'abre', valor: caracter });
      posicion += 1;
      continue;
    }

    if (caracter === ')') {
      tokens.push({ tipo: 'cierra', valor: caracter });
      posicion += 1;
      continue;
    }

    if (caracter === ',') {
      tokens.push({ tipo: 'coma', valor: caracter });
      posicion += 1;
      continue;
    }

    throw errorFormula(`carácter no permitido "${caracter}".`);
  }

  tokens.push({ tipo: 'eof', valor: null });
  return tokens;
};

class EvaluadorExpresion {
  constructor(tokens, valores, variablesPermitidas) {
    this.tokens = tokens;
    this.posicion = 0;
    this.valores = valores;
    this.variablesPermitidas = variablesPermitidas;
  }

  actual() {
    return this.tokens[this.posicion];
  }

  consumir(tipo, valor) {
    const token = this.actual();

    if (token.tipo !== tipo || (valor !== undefined && token.valor !== valor)) {
      throw errorFormula(`se esperaba ${valor ?? tipo}.`);
    }

    this.posicion += 1;
    return token;
  }

  parse() {
    const resultado = this.expresion();
    this.consumir('eof');
    return resultado;
  }

  expresion() {
    let valor = this.termino();

    while (
      this.actual().tipo === 'operador' &&
      (this.actual().valor === '+' || this.actual().valor === '-')
    ) {
      const operador = this.actual().valor;
      this.posicion += 1;
      const derecha = this.termino();
      valor = operador === '+' ? valor + derecha : valor - derecha;
    }

    return valor;
  }

  termino() {
    let valor = this.factor();

    while (
      this.actual().tipo === 'operador' &&
      (this.actual().valor === '*' || this.actual().valor === '/' || this.actual().valor === '%')
    ) {
      const operador = this.actual().valor;
      this.posicion += 1;
      const derecha = this.factor();

      if (operador === '*') valor *= derecha;
      else if (operador === '/') valor /= derecha;
      else valor %= derecha;
    }

    return valor;
  }

  factor() {
    if (this.actual().tipo === 'operador' && this.actual().valor === '+') {
      this.posicion += 1;
      return this.factor();
    }

    if (this.actual().tipo === 'operador' && this.actual().valor === '-') {
      this.posicion += 1;
      return -this.factor();
    }

    return this.potencia();
  }

  potencia() {
    const base = this.primario();

    if (this.actual().tipo === 'operador' && this.actual().valor === '^') {
      this.posicion += 1;
      const exponente = this.factor();
      return base ** exponente;
    }

    return base;
  }

  primario() {
    const token = this.actual();

    if (token.tipo === 'numero') {
      this.posicion += 1;
      return token.valor;
    }

    if (token.tipo === 'identificador') {
      this.posicion += 1;

      if (this.actual().tipo === 'abre') {
        return this.llamarFuncion(token.valor);
      }

      if (!this.variablesPermitidas.has(token.valor)) {
        throw errorFormula(`la variable "${token.valor}" no está permitida en esta fórmula.`);
      }

      if (!Object.prototype.hasOwnProperty.call(this.valores, token.valor)) {
        throw errorFormula(`no hay valor para la variable "${token.valor}".`);
      }

      return Number(this.valores[token.valor]);
    }

    if (token.tipo === 'abre') {
      this.posicion += 1;
      const valor = this.expresion();
      this.consumir('cierra');
      return valor;
    }

    throw errorFormula('se esperaba un número, una variable o una operación.');
  }

  llamarFuncion(nombre) {
    const funcion = FUNCIONES[nombre];

    if (!funcion) {
      throw errorFormula(`la función "${nombre}" no está permitida.`);
    }

    this.consumir('abre');

    const argumentos = [];

    if (this.actual().tipo !== 'cierra') {
      argumentos.push(this.expresion());

      while (this.actual().tipo === 'coma') {
        this.posicion += 1;
        argumentos.push(this.expresion());
      }
    }

    this.consumir('cierra');

    if (argumentos.length < funcion.aridad[0] || argumentos.length > funcion.aridad[1]) {
      throw errorFormula(`la función "${nombre}" recibe una cantidad de argumentos no válida.`);
    }

    return funcion.fn(...argumentos);
  }
}

const evaluarExpresion = (expresion, valores, variablesPermitidas) => {
  if (typeof expresion !== 'string' || !expresion.trim()) {
    throw errorFormula('la expresión está vacía.');
  }

  if (expresion.length > 2000) {
    throw errorFormula('la expresión es demasiado larga.');
  }

  const tokens = tokenizar(expresion);
  const evaluador = new EvaluadorExpresion(tokens, valores, variablesPermitidas);
  const resultado = evaluador.parse();

  if (!Number.isFinite(resultado)) {
    throw errorFormula('la expresión no produce un número finito.');
  }

  return resultado;
};

const obtenerDefinicion = (clave) => DEFINICIONES[clave] || null;

const obtenerDefiniciones = () => ORDEN_FORMULAS.map((clave) => {
  const definicion = DEFINICIONES[clave];
  return {
    clave: definicion.clave,
    nombre: definicion.nombre,
    descripcion: definicion.descripcion,
    expresionPorDefecto: definicion.expresion,
    variables: definicion.variables.map((variable) => ({ ...variable })),
  };
});

const validarExpresion = (clave, expresion) => {
  const definicion = obtenerDefinicion(clave);

  if (!definicion) {
    throw errorHttp('Fórmula no encontrada.', 404);
  }

  const variablesPermitidas = new Set(definicion.variables.map((variable) => variable.clave));
  const valores = {};

  definicion.variables.forEach((variable) => {
    valores[variable.clave] = VALORES_MUESTRA[variable.clave] ?? 100;
  });

  return evaluarExpresion(expresion, valores, variablesPermitidas);
};

const evaluarFormulaSegura = (clave, valores, formulas = {}) => {
  const definicion = obtenerDefinicion(clave);

  if (!definicion) {
    throw new Error(`Fórmula desconocida: ${clave}`);
  }

  const variablesPermitidas = new Set(definicion.variables.map((variable) => variable.clave));
  const expresionPersonalizada = formulas && typeof formulas[clave] === 'string'
    ? formulas[clave]
    : null;

  if (expresionPersonalizada) {
    try {
      return evaluarExpresion(expresionPersonalizada, valores, variablesPermitidas);
    } catch (error) {
      console.error(`[FÓRMULA] "${clave}" no se pudo evaluar; se usa la fórmula por defecto: ${error.message}`);
    }
  }

  return evaluarExpresion(definicion.expresion, valores, variablesPermitidas);
};

module.exports = {
  DEFINICIONES,
  ORDEN_FORMULAS,
  obtenerDefinicion,
  obtenerDefiniciones,
  validarExpresion,
  evaluarFormulaSegura,
};
