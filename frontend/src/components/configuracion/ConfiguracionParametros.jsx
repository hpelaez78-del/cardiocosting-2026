import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';
import { formatearNumero } from '../../utils/formato';

export default function ConfiguracionParametros() {
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('parametros.editar');
  const [parametro, setParametro] = useState(null);
  const [horas, setHoras] = useState('182');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargar = async () => {
    setLoading(true);
    try {
      const res = await api.get('/parametros');
      const lista = Array.isArray(res?.data) ? res.data : [];
      const item = lista.find((fila) => fila.clave === 'horas_mes_directos') || null;
      setParametro(item);
      setHoras(item?.valor ?? '182');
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
      const res = await api.put('/parametros/horas_mes_directos', {
        valor: Number(horas),
      });
      setParametro(res?.data?.data || null);
      setMensaje('Horas mensuales actualizadas. El costo del personal directo se recalcula al consultar el Evaluador.');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron actualizar las horas mensuales.');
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
        Las horas mensuales de esta pantalla se usan para calcular el costo por minuto de todo el personal directo.
        Inicialmente son <strong>182 horas</strong>, equivalentes a 42 horas semanales (Ley 2101 de 2021).
      </p>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {mensaje && <div className="mt-4 rounded-xl border border-lime-200 bg-lime-50 p-3 text-sm text-lime-800">{mensaje}</div>}

      <form onSubmit={guardar} className="mt-5 max-w-xl rounded-xl border border-slate-200 bg-slate-50 p-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">Horas mensuales para personal directo</span>
          <input
            type="number"
            min="1"
            max="744"
            step="1"
            value={horas}
            onChange={(event) => setHoras(event.target.value)}
            aria-label="Horas mensuales para personal directo"
            title="Horas mensuales que se usan en el costo por minuto del personal directo."
            disabled={!puedeEditar}
            className="rounded border border-slate-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            required
          />
        </label>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          Si cambias este valor, el costo por hora y por minuto de los roles directos se recalcula en la próxima consulta.
        </p>
        {puedeEditar && (
          <button type="submit" disabled={saving} className="mt-4 rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
            {saving ? 'Guardando...' : 'Guardar parámetro'}
          </button>
        )}
        {parametro?.updated_at && (
          <p className="mt-3 text-[11px] text-slate-400">
            Última actualización: {new Date(parametro.updated_at).toLocaleString('es-CO')}
          </p>
        )}
      </form>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600">
        <p className="font-semibold text-slate-700">Valor de referencia</p>
        <p className="mt-1">
          42 horas semanales × 52 semanas ÷ 12 meses = {formatearNumero(182, 0)} horas mensuales.
        </p>
      </div>
    </div>
  );
}
