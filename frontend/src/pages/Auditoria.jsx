import { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { ROLES } from '../auth/roles';
import { useAuth } from '../context/AuthContext';

const ENTIDADES = [
  { value: '', label: 'Todas las entidades' },
  { value: 'sedes', label: 'Sedes' },
  { value: 'examenes', label: 'Exámenes' },
  { value: 'personal', label: 'Personal' },
  { value: 'insumos', label: 'Insumos' },
  { value: 'convenios', label: 'Convenios' },
  { value: 'volumenes', label: 'Volúmenes' },
  { value: 'simulaciones', label: 'Simulaciones' },
  { value: 'auth', label: 'Cuenta' },
];

const formatearFecha = (valor) => {
  if (!valor) {
    return '-';
  }

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-CO');
};

const colorAccion = (accion) => {
  if (accion === 'POST') return 'bg-emerald-50 text-emerald-700 ring-emerald-200';
  if (accion === 'DELETE') return 'bg-rose-50 text-rose-700 ring-rose-200';
  return 'bg-amber-50 text-amber-700 ring-amber-200';
};

export default function Auditoria() {
  const [registros, setRegistros] = useState([]);
  const [entidad, setEntidad] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { puede } = useAuth();
  const esAdministrador = puede(ROLES.ADMINISTRADOR);

  const cargar = async () => {
    if (!esAdministrador) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const query = entidad ? `?entidad=${encodeURIComponent(entidad)}&limit=200` : '?limit=200';
      const res = await api.get(`/auditoria${query}`);
      setRegistros(Array.isArray(res?.data?.registros) ? res.data.registros : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo cargar la auditoría.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, [entidad, esAdministrador]);

  if (!esAdministrador) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">
        Solo los administradores pueden consultar la auditoría.
      </div>
    );
  }

  return (
    <div className="max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-slate-500">Trazabilidad</p>
          <h1 className="text-2xl font-bold text-slate-900">Auditoría de cambios</h1>
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="auditoria-entidad">Entidad</label>
            <select
              id="auditoria-entidad"
              value={entidad}
              onChange={(event) => setEntidad(event.target.value)}
              title="Filtra los registros de auditoría por tipo de entidad."
              className="rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 shadow-sm"
            >
              {ENTIDADES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
          <button type="button" onClick={cargar} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Refrescar
          </button>
        </div>
      </div>

      <AyudaPantalla titulo="Ayuda · Auditoría">
        <p>
          Consulta los cambios realizados por la API: creación, edición y eliminación de sedes, exámenes, personal, insumos, convenios, volúmenes y simulaciones.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Entidad:</strong> filtra los registros por tipo de dato.</li>
          <li><strong>Refrescar:</strong> vuelve a consultar los últimos 200 registros.</li>
          <li><strong>Ver detalles:</strong> muestra la ruta, el estado HTTP, los datos enviados y, cuando aplica, el estado anterior del registro.</li>
        </ul>
        <p>
          Las contraseñas y claves se ocultan en los detalles. Los cambios hechos directamente con SQL sobre la base de datos no aparecen aquí; solo las operaciones exitosas pasan por la API.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
        Se registran los cambios exitosos realizados por la API (crear, actualizar y eliminar). Los detalles sensibles de contraseña se guardan redactados.
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando auditoría...</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Acción</th>
                <th className="px-4 py-3">Entidad</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Detalles</th>
              </tr>
            </thead>
            <tbody>
              {registros.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No hay registros de auditoría todavía.
                  </td>
                </tr>
              ) : (
                registros.map((registro) => (
                  <tr key={registro.id} className="border-t border-slate-200 align-top">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatearFecha(registro.created_at)}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{registro.usuario_nombre || registro.usuario_email || 'Sistema'}</p>
                      <p className="text-xs text-slate-500">{registro.usuario_email || ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ring-1 ${colorAccion(registro.accion)}`}>
                        {registro.accion}
                      </span>
                    </td>
                    <td className="px-4 py-3">{registro.entidad || '-'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{registro.entidad_id || '-'}</td>
                    <td className="px-4 py-3">{registro.estado || '-'}</td>
                    <td className="px-4 py-3">
                      <details className="max-w-md">
                        <summary className="cursor-pointer text-xs font-medium text-cyan-700">Ver detalles</summary>
                        <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] leading-4 text-slate-100">
                          {JSON.stringify(registro.detalles || {}, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
