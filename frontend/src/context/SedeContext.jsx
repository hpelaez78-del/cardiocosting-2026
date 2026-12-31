import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const SedeContext = createContext(null);

export function SedeProvider({ children }) {
  const [sedes, setSedes] = useState([]);
  const [selectedSede, setSelectedSede] = useState(() => {
    try {
      return localStorage.getItem('selectedSede') || 'ibague';
    } catch {
      return 'ibague';
    }
  });

  useEffect(() => {
    if (!sedes.length || !selectedSede) return;
    if (sedes.some((sede) => String(sede.id) === String(selectedSede))) return;

    const sedeValida = sedes.find((sede) => String(sede.id).toLowerCase() === 'ibague') || sedes[0];
    if (sedeValida) {
      setSelectedSede(sedeValida.id);
    }
  }, [sedes, selectedSede]);

  const value = useMemo(
    () => ({ sedes, setSedes, selectedSede, setSelectedSede }),
    [sedes, selectedSede]
  );

  return <SedeContext.Provider value={value}>{children}</SedeContext.Provider>;
}

export function useSedeContext() {
  const context = useContext(SedeContext);
  if (!context) {
    throw new Error('useSedeContext debe usarse dentro de SedeProvider');
  }
  return context;
}
