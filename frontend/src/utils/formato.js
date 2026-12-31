const numeroSeguro = (valor) => {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : 0;
};

export const formatearNumero = (valor, decimales = 0) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(numeroSeguro(valor));

export const formatearMoneda = (valor) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numeroSeguro(valor));

/**
 * Interpreta un valor escrito por el usuario en formato colombiano.
 * Acepta 1.234.567,89, 1234567,89, 1234567.89 y 1234567.
 * Devuelve un string con punto decimal, listo para los formularios.
 */
export const parsearNumero = (valor) => {
  if (valor === undefined || valor === null) return '';
  let texto = String(valor).trim();
  if (!texto) return '';

  texto = texto.replace(/[^\d.,-]/g, '');
  if (!texto) return '';

  if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else {
    const puntos = (texto.match(/\./g) || []).length;
    if (puntos > 1) {
      texto = texto.replace(/\./g, '');
    } else if (puntos === 1) {
      const [entero, decimales] = texto.split('.');
      if (decimales.length === 3 && entero.length > 0) {
        texto = `${entero}${decimales}`;
      }
    }
  }

  const numero = Number(texto);
  return Number.isFinite(numero) ? String(numero) : '';
};
