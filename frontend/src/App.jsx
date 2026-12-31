import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import Auditoria from './pages/Auditoria';
import Configuracion from './pages/Configuracion';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SedeProvider } from './context/SedeContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Reportes from './pages/Reportes';
import Sedes from './pages/Sedes';
import Personal from './pages/Personal';
import Convenios from './pages/Convenios';
import Examenes from './pages/Examenes';
import Insumos from './pages/Insumos';
import Equipos from './pages/Equipos';
import Globales from './pages/Globales';
import Volumenes from './pages/Volumenes';
import Simulador from './pages/Simulador';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" replace />;
};

const RutaPermiso = ({ permiso, children }) => {
  const { tienePermiso } = useAuth();

  if (!tienePermiso(permiso)) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        No tienes permisos para acceder a este módulo. Solicita acceso al administrador.
      </div>
    );
  }

  return children;
};

export default function App() {
  return (
    <AuthProvider>
      <SedeProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route
                path="reportes"
                element={<RutaPermiso permiso="evaluador.ver"><Reportes /></RutaPermiso>}
              />
              <Route path="evaluador" element={<Navigate to="/reportes" replace />} />
              <Route
                path="sedes"
                element={<RutaPermiso permiso="sedes.ver"><Sedes /></RutaPermiso>}
              />
              <Route
                path="examenes"
                element={<RutaPermiso permiso="examenes.ver"><Examenes /></RutaPermiso>}
              />
              <Route
                path="personal"
                element={<RutaPermiso permiso="personal.ver"><Personal /></RutaPermiso>}
              />
              <Route
                path="convenios"
                element={<RutaPermiso permiso="convenios.ver"><Convenios /></RutaPermiso>}
              />
              <Route
                path="insumos"
                element={<RutaPermiso permiso="insumos.ver"><Insumos /></RutaPermiso>}
              />
              <Route
                path="equipos"
                element={<RutaPermiso permiso="equipos.ver"><Equipos /></RutaPermiso>}
              />
              <Route
                path="globales"
                element={<RutaPermiso permiso="globales.ver"><Globales /></RutaPermiso>}
              />
              <Route
                path="volumenes"
                element={<RutaPermiso permiso="volumenes.ver"><Volumenes /></RutaPermiso>}
              />
              <Route
                path="simulador"
                element={<RutaPermiso permiso="simulador.ver"><Simulador /></RutaPermiso>}
              />
              <Route
                path="auditoria"
                element={<RutaPermiso permiso="auditoria.ver"><Auditoria /></RutaPermiso>}
              />
              <Route path="configuracion" element={<Configuracion />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SedeProvider>
    </AuthProvider>
  );
}
