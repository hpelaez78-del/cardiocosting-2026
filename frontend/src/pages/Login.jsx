import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ShieldCheck, Stethoscope } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { setSesion } = useAuth();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/auth/login', { email, password });

      localStorage.setItem('token', res.data.token);

      if (res.data.usuario) {
        setSesion(res.data.usuario);
      }

      navigate('/');
    } catch (err) {
      if (err.response && err.response.data && err.response.data.error) {
        setError(err.response.data.error);
      } else {
        setError('Error al conectar con el servidor. Revisa tu conexión.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="h-1.5 bg-gradient-to-r from-lime-600 via-lime-500 to-sky-500" />
      <div className="mx-auto flex min-h-[calc(100vh-6px)] max-w-7xl flex-col px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-6 flex items-center justify-between gap-4">
          <img src="/logo.png" alt="Cardiología Siglo XXI" className="h-12 w-auto" />
          <span className="hidden rounded-full border border-lime-200 bg-lime-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-lime-700 sm:inline-flex">
            CardioCosting 2026
          </span>
        </header>

        <div className="mx-auto grid w-full max-w-6xl flex-1 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="relative hidden overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(255,255,255,0.20),_transparent_38%),linear-gradient(135deg,_#075a6c,_#0c8fa9_55%,#10b0cc)] p-10 lg:flex lg:flex-col lg:justify-between">
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/20" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full border border-white/15" />

            <div className="relative z-10">
              <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.25em] text-white">
                <Activity className="h-3.5 w-3.5" />
                Cardiología no invasiva
              </div>
              <h1 className="max-w-lg text-4xl font-black leading-tight tracking-tight text-white xl:text-5xl">
                Control financiero clínico y operativo para la red de atención.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-6 text-sky-50/90">
                Centraliza costos, rentabilidad por procedimiento, convenios y simulación de escenarios del negocio médico.
              </p>
            </div>

            <div className="relative z-10 grid gap-4">
              <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime-400/20 text-lime-200 ring-1 ring-lime-200/30">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Acceso protegido por roles</p>
                  <p className="text-xs text-sky-50/80">Autenticación JWT y permisos por módulo</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-sm">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lime-400/20 text-lime-200 ring-1 ring-lime-200/30">
                  <Stethoscope className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">Operación clínica y financiera</p>
                  <p className="text-xs text-sky-50/80">Módulos de sede, personal, tarifas y simulación</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center p-6 sm:p-10 lg:p-12">
            <div className="w-full max-w-md">
              <div className="mb-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-sky-600">Acceso autorizado</p>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-900">Iniciar sesión</h2>
                <p className="mt-3 text-sm text-slate-500">
                  Ingresa con las credenciales asignadas por el administrador.
                </p>
              </div>

              {error && (
                <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="login-email">
                    Correo electrónico
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    title="Correo electrónico registrado por el administrador del sistema."
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
                    placeholder="nombre@dominio.com"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="login-password">
                    Contraseña
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    title="Contraseña asignada a tu usuario. Si no la tienes, solicítala al administrador."
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
                    placeholder="••••••••"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  title="Valida tus credenciales e ingresa al dashboard."
                  className="inline-flex w-full items-center justify-center rounded-2xl bg-lime-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-sky-500 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? 'Validando credenciales...' : 'Ingresar al dashboard'}
                </button>
              </form>

              <div className="mt-8 border-t border-slate-200 pt-5">
                <AyudaPantalla titulo="¿Necesitas ayuda para ingresar?">
                  <ul className="list-disc space-y-1 pl-5">
                    <li>Usa el correo y la contraseña asignados por el administrador.</li>
                    <li>Si no los tienes, solicítalos al administrador del sistema.</li>
                    <li>No hay usuarios ni contraseñas por defecto.</li>
                  </ul>
                </AyudaPantalla>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
