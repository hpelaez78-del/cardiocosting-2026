import { useEffect, useState } from 'react';

const CLAVE = 'selectedConvenio';

/**
 * Mantiene el convenio seleccionado entre páginas y recargas de la aplicación.
 */
export default function useConvenioSeleccionado() {
  const [selectedConvenioId, setSelectedConvenioId] = useState(() => {
    try {
      return localStorage.getItem(CLAVE) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    if (!selectedConvenioId) {
      return;
    }

    try {
      localStorage.setItem(CLAVE, selectedConvenioId);
    } catch {
      // Si el almacenamiento está bloqueado, la selección sigue funcionando en memoria.
    }
  }, [selectedConvenioId]);

  return [selectedConvenioId, setSelectedConvenioId];
}
