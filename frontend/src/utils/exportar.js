const escaparCelda = (valor) => {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  return `"${texto.replace(/"/g, '""')}"`;
};

/**
 * Descarga una lista de objetos como CSV compatible con Excel en español.
 * Usa punto y coma como separador y agrega BOM UTF-8.
 */
export const exportarCsv = (nombreArchivo, filas) => {
  const lista = Array.isArray(filas) ? filas : [];

  if (lista.length === 0) {
    return;
  }

  const encabezados = Object.keys(lista[0]);
  const lineas = [
    encabezados.map(escaparCelda).join(';'),
    ...lista.map((fila) => encabezados.map((columna) => escaparCelda(fila[columna])).join(';')),
  ];
  const contenido = `\uFEFF${lineas.join('\r\n')}`;
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo.endsWith('.csv') ? nombreArchivo : `${nombreArchivo}.csv`;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const nombreArchivoReporte = (base, sufijo) => {
  const fecha = new Date().toISOString().slice(0, 10);
  return `${base}-${sufijo || 'reporte'}-${fecha}.csv`;
};
