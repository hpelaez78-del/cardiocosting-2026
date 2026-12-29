const errorHttp = (mensaje, status = 400) => {
  const error = new Error(mensaje);
  error.status = status;
  return error;
};

/**
 * Traduce errores internos a respuestas seguras para el cliente.
 * Los errores de validación propios llevan `status` 4xx y un mensaje pensado para el usuario.
 */
const responderError = (res, error, contexto = 'API') => {
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
    ? error.status
    : null;

  if (status) {
    return res.status(status).json({ error: error.message });
  }

  console.error(`[${contexto}]`, error);

  switch (error?.code) {
    case '23505':
      return res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
    case '23503':
      return res.status(400).json({ error: 'La referencia indicada no existe.' });
    case '23502':
      return res.status(400).json({ error: 'Faltan datos obligatorios.' });
    case '23514':
    case '22P02':
    case '22003':
    case '22007':
    case '22008':
      return res.status(400).json({ error: 'Datos inválidos.' });
    default:
      return res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

module.exports = { responderError, errorHttp };
