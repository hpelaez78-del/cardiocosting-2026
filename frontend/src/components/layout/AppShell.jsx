import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import api from '../../api/axiosConfig';
import CambiarPasswordModal from '../CambiarPasswordModal';
import { ROLES } from '../../auth/roles';
import { useAuth } from '../../context/AuthContext';
import { useSedeContext } from '../../context/SedeContext';
import {
  Activity,
  BarChart3,
  Boxes,
  Building2,
  ChevronDown,
  CircleUserRound,
  History,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Microscope,
  Stethoscope,
  TrendingUp,
  Users,
} from 'lucide-react';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/evaluador', label: 'Evaluador', icon: Activity },
  { to: '/sedes', label: 'Sedes', icon: Building2 },
  { to: '/examenes', label: 'Exámenes', icon: Microscope },
  { to: '/personal', label: 'Personal', icon: Users },
  { to: '/convenios', label: 'Convenios', icon: Stethoscope },
  { to: '/insumos', label: 'Insumos', icon: Boxes },
  { to: '/volumenes', label: 'Volúmenes', icon: BarChart3 },
  { to: '/simulador', label: 'Simulador', icon: TrendingUp },
  { to: '/auditoria', label: 'Auditoría', icon: History, soloAdmin: true },
];

const routeTitles = {
  '/': { title: 'Dashboard', subtitle: 'Rentabilidad y costos por sede' },
  '/evaluador': { title: 'Evaluador', subtitle: 'Análisis financiero por examen' },
  '/sedes': { title: 'Sedes', subtitle: 'Costos fijos y estructura operativa' },
  '/examenes': { title: 'Exámenes', subtitle: 'Catálogo y parámetros de costo' },
  '/personal': { title: 'Personal', subtitle: 'Nómina y tiempo de atención' },
  '/convenios': { title: 'Convenios', subtitle: 'Tarifas por EPS / convenio' },
  '/insumos': { title: 'Insumos', subtitle: 'Detalle de materiales por examen' },
  '/volumenes': { title: 'Volúmenes', subtitle: 'Volumen mensual por sede y examen' },
  '/simulador': { title: 'Simulador', subtitle: 'Escenarios y proyecciones' },
  '/auditoria': { title: 'Auditoría', subtitle: 'Trazabilidad de cambios' },
};

const clasesNav = ({ isActive }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
    isActive
      ? 'bg-cyan-500/10 text-cyan-200 ring-1 ring-cyan-400/25'
      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
  }`;

export default function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { sedes, setSedes, selectedSede, setSelectedSede } = useSedeContext();
  const { usuario, limpiarSesion } = useAuth();
  const [mostrarCambioPassword, setMostrarCambioPassword] = useState(false);
  const current = routeTitles[location.pathname] || routeTitles['/'];
  const navItemsVisibles = navItems.filter(
    (item) => !item.soloAdmin || usuario?.rol === ROLES.ADMINISTRADOR
  );

  useEffect(() => {
    let activo = true;

    const loadSedes = async () => {
      try {
        const res = await api.get('/sedes');
        if (!activo) {
          return;
        }

        const list = Array.isArray(res?.data) ? res.data : [];
        setSedes(list);

        if (list.length > 0) {
          setSelectedSede((actual) =>
            actual && list.some((sede) => sede.id === actual) ? actual : list[0].id
          );
        }
      } catch (error) {
        console.error('Error cargando sedes en shell:', error);
      }
    };

    loadSedes();

    return () => {
      activo = false;
    };
  }, [setSedes, setSelectedSede]);

  useEffect(() => {
    if (selectedSede) {
      localStorage.setItem('selectedSede', selectedSede);
    }
  }, [selectedSede]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    localStorage.removeItem('selectedSede');
    localStorage.removeItem('selectedConvenio');
    limpiarSesion();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 lg:flex">
          <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/15 ring-1 ring-cyan-400/40">
              <Stethoscope className="h-5 w-5 text-cyan-300" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-cyan-300/80">
                Cardiología
              </p>
              <h2 className="text-lg font-bold tracking-tight text-white">Siglo XXI</h2>
            </div>
          </div>

          <div className="px-4 py-5">
            <p className="mb-3 px-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
              Módulos
            </p>
            <nav className="space-y-1.5">
              {navItemsVisibles.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'} className={clasesNav}>
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="mt-auto border-t border-slate-800 p-4">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <p className="text-[10px] uppercase tracking-[0.22em] text-slate-400">Sesión</p>
              <p className="mt-2 text-sm font-medium text-slate-200">{usuario?.rol || 'Sin rol'}</p>
              <p className="mt-1 text-[11px] text-slate-400">CardioCosting 2026</p>
            </div>
          </div>
        </aside>

        <div className="flex-1">
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 lg:hidden">
                  <Stethoscope className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                    Operación financiera
                  </p>
                  <h1 className="text-lg font-bold tracking-tight text-slate-900">CardioCosting</h1>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="text-xs font-medium text-slate-500">Sede</span>
                  <select
                    value={selectedSede}
                    onChange={(event) => setSelectedSede(event.target.value)}
                    className="bg-transparent pr-1 text-sm font-semibold text-slate-800 focus:outline-none"
                    aria-label="Sede activa"
                  >
                    {sedes.length > 0 ? (
                      sedes.map((sede) => (
                        <option key={sede.id} value={sede.id}>
                          {sede.nombre || `Sede ${sede.id}`}
                        </option>
                      ))
                    ) : (
                      <option value="">Cargando sedes...</option>
                    )}
                  </select>
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-100 text-cyan-700">
                    <CircleUserRound className="h-4 w-4" />
                  </div>
                  <div className="hidden text-left sm:block">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      {usuario?.rol || 'Usuario'}
                    </p>
                    <p className="max-w-[10rem] truncate text-sm font-semibold text-slate-800">
                      {usuario?.nombre || 'Sin nombre'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMostrarCambioPassword(true)}
                  title="Cambiar contraseña"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:border-slate-300 hover:text-slate-900"
                >
                  <KeyRound className="h-4 w-4" />
                  <span className="hidden sm:inline">Clave</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </div>
            </div>
          </header>

          <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
            {navItemsVisibles.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </NavLink>
            ))}
          </nav>

          <main className="p-4 sm:p-6 lg:p-8">
            <div className="mb-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                {current.title}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {current.subtitle}
              </h2>
            </div>

            <Outlet />
          </main>
        </div>
      </div>

      {mostrarCambioPassword && (
        <CambiarPasswordModal onClose={() => setMostrarCambioPassword(false)} />
      )}
    </div>
  );
}
