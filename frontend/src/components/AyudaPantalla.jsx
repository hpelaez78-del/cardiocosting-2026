import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';

export default function AyudaPantalla({ titulo = 'Ayuda de esta pantalla', children, abiertaInicial = false }) {
  const [abierta, setAbierta] = useState(abiertaInicial);

  return (
    <section
      className={`mb-4 rounded-2xl border border-sky-200 bg-sky-50/70 text-sm text-slate-600 ${
        abierta ? 'p-4' : 'px-4 py-3'
      }`}
    >
      <button
        type="button"
        onClick={() => setAbierta((valor) => !valor)}
        aria-expanded={abierta}
        className="flex w-full items-center gap-2 text-left text-sm font-semibold text-sky-800"
      >
        <HelpCircle className="h-4 w-4 shrink-0" />
        <span>{titulo}</span>
        <ChevronDown
          className={`ml-auto h-4 w-4 transition ${abierta ? 'rotate-180' : ''}`}
        />
      </button>

      {abierta && <div className="mt-3 space-y-2 leading-6">{children}</div>}
    </section>
  );
}
