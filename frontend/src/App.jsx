import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import Auditoria from './pages/Auditoria';
import { AuthProvider } from './context/AuthContext';
import { SedeProvider } from './context/SedeContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import EvaluadorSede from './pages/EvaluadorSede';
import Sedes from './pages/Sedes';
import Personal from './pages/Personal';
import Convenios from './pages/Convenios';
import Examenes from './pages/Examenes';
import Insumos from './pages/Insumos';
import Volumenes from './pages/Volumenes';
import Simulador from './pages/Simulador';

const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" replace />;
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
              <Route path="evaluador" element={<EvaluadorSede />} />
              <Route path="sedes" element={<Sedes />} />
              <Route path="examenes" element={<Examenes />} />
              <Route path="personal" element={<Personal />} />
              <Route path="convenios" element={<Convenios />} />
              <Route path="insumos" element={<Insumos />} />
              <Route path="volumenes" element={<Volumenes />} />
              <Route path="simulador" element={<Simulador />} />
              <Route path="auditoria" element={<Auditoria />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SedeProvider>
    </AuthProvider>
  );
}
