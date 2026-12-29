import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/axiosConfig';

const AuthContext = createContext(null);

const leerUsuarioLocal = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario') || '{}');
  } catch {
    return {};
  }
};

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(leerUsuarioLocal);

  const setSesion = useCallback((nuevoUsuario) => {
    if (!nuevoUsuario || typeof nuevoUsuario !== 'object') {
      return;
    }

    localStorage.setItem('usuario', JSON.stringify(nuevoUsuario));
    setUsuario(nuevoUsuario);
  }, []);

  const limpiarSesion = useCallback(() => {
    localStorage.removeItem('usuario');
    setUsuario({});
  }, []);

  const recargarUsuario = useCallback(async () => {
    const res = await api.get('/auth/me');
    const nuevoUsuario = res?.data?.usuario || {};
    setSesion(nuevoUsuario);
    return nuevoUsuario;
  }, [setSesion]);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      return undefined;
    }

    let activo = true;

    api.get('/auth/me')
      .then((res) => {
        if (activo) {
          setSesion(res?.data?.usuario || {});
        }
      })
      .catch(() => {
        // El interceptor de axios se encarga de los 401.
      });

    return () => {
      activo = false;
    };
  }, [setSesion]);

  const value = useMemo(
    () => ({
      usuario,
      setSesion,
      limpiarSesion,
      recargarUsuario,
      puede: (...roles) => Boolean(usuario?.rol) && roles.includes(usuario.rol),
      tienePermiso: (permiso) =>
        usuario?.rol === 'ADMINISTRADOR' ||
        (Array.isArray(usuario?.permisos) && usuario.permisos.includes(permiso)),
    }),
    [usuario, setSesion, limpiarSesion, recargarUsuario]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }

  return context;
}
