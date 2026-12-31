import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';

export default function ConfiguracionParametros() {
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('parametros.editar');
  const [parametros, setParametros] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [valores, setValores] = useState({
    horas_mes_directos: '',
    provisiones_pct_default: '',
    sede_inicial: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargar = async () => {
    setLoading(true);
    try {
      const [parametrosRes, referenciasRes] = await Promise.all([
        api.get('/parametros'),
        api.get('/referencias'),
      ]);
      const lista = Array.isArray(parametrosRes?.data) ? parametrosRes.data : [];
      const listaSedes = Array.isArray(referenciasRes?.data?.sedes) ? referenciasRes.data.sedes : [];
      const buscar = (clave) => lista.find((fila) => fila.clave === clave)?.valor ?? '';
      setParametros(lista);
      setSedes(listaSedes);
      setValores({
        horas_mes_directos: buscar('horas_mes_directos'),
        provisiones_pct_default: buscar('provisiones_pct_default'),
        sede_inicial: buscar('sede_inicial'),
      });
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los parámetros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const guardar = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMensaje('');

    try {
      const cambios = [
        ['horas_mes_directos', Number(valores.horas_mes_directos)],
        ['provisiones_pct_default', Number(valores.provisiones_pct_default)],
        ['sede_inicial', valores.sede_inicial],
      ];

      for (const [clave, valor] of cambios) {
        const res = await api.put(`/parametros/${clave}`, { valor });
        if (res?.data?.data) {
          setParametros((actuales) => {
            const restantes = actuales.filter((item) => item.clave !== clave);
            return [...restantes, res.data.data].sort((a, b) => a.clave.localeCompare(b.clave));
          });
        }
      }
      setMensaje('Parámetros actualizados. Los cálculos y valores por defecto se usarán en la próxima consulta.');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron actualizar los parámetros.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando parámetros...</div>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Parámetros de costos</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
        Estos valores se leen de la base de datos y se usan en los cálculos y en los valores por defecto de la aplicación.
      </p>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {mensaje && <div className="mt-4 rounded-xl border border-lime-200 bg-lime-50 p-3 text-sm text-lime-800">{mensaje}</div>}

      <form onSubmit={guardar} className="mt-5 max-w-2xl rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Horas mensuales para personal directo</span>
            <input
              type="number"
              min="1"
              max="744"
              step="1"
              value={valores.horas_mes_directos}
              onChange={(event) => setValores({ ...valores, horas_mes_directos: event.target.value })}
              aria-label="Horas mensuales para personal directo"
              title="Horas mensuales que se usan en el costo por minuto del personal directo."
              disabled={!puedeEditar}
              className="rounded border border-slate-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Provisión por defecto para nuevos cargos (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={valores.provisiones_pct_default}
              onChange={(event) => setValores({ ...valores, provisiones_pct_default: event.target.value })}
              aria-label="Porcentaje de provisiones por defecto"
              title="Porcentaje de provisiones que se propone al crear un nuevo cargo directo o administrativo."
              disabled={!puedeEditar}
              className="rounded border border-slate-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              required
            />
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-xs font-medium text-slate-500">Sede inicial</span>
            <select
              value={valores.sede_inicial}
              onChange={(event) => setValores({ ...valores, sede_inicial: event.target.value })}
              aria-label="Sede inicial"
              title="Sede que se selecciona al ingresar si el navegador no tiene una sede guardada."
              disabled={!puedeEditar}
              className="rounded border border-slate-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              required
            >
              <option value="">Selecciona una sede...</option>
              {sedes.map((sede) => (
                <option key={sede.id} value={sede.id}>{sede.nombre}</option>
              ))}
            </select>
          </label>
        </div>

        <p className="mt-3 text-xs leading-5 text-slate-500">
          El personal directo usa las horas mensuales para su costo por minuto. La provisión por defecto solo se propone
          al crear un nuevo cargo; los cargos existentes conservan su porcentaje. La sede inicial se usa si el navegador
          no tiene una sede guardada.
        </p>
        {puedeEditar && (
          <button type="submit" disabled={saving} className="mt-4 rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
            {saving ? 'Guardando...' : 'Guardar parámetros'}
          </button>
        )}

        {parametros.length > 0 && (
          <div className="mt-4 text-[11px] text-slate-400">
            Parámetros configurados: {parametros.map((item) => item.clave).join(', ')}.
          </div>
        )}
      </form>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
        <p className="font-semibold text-slate-700">Referencia</p>
        <p className="mt-1">
          Horas mensuales equivalentes a 42 horas semanales: 42 × 52 ÷ 12 = {valores.horas_mes_directos || '—'}.
        </p>
      </div>
    </div>
  );
}
