import { useEffect, useState } from 'react';
import { formatearNumero, parsearNumero } from '../utils/formato';

/**
 * Campo de valor monetario con formato colombiano de miles y decimales.
 * Mientras está enfocado permite editar el número; al salir lo presenta
 * nuevamente con puntos de miles y coma decimal.
 */
export default function MonedaInput({
  value,
  onChange,
  className = '',
  decimales = 2,
  ...props
}) {
  const [enfocado, setEnfocado] = useState(false);
  const [texto, setTexto] = useState(formatearNumero(value, decimales));

  useEffect(() => {
    if (!enfocado) {
      setTexto(formatearNumero(value, decimales));
    }
  }, [value, enfocado, decimales]);

  const handleFocus = (event) => {
    setEnfocado(true);
    const valorPlano = value === undefined || value === null || value === ''
      ? ''
      : String(value);
    setTexto(valorPlano);
    requestAnimationFrame(() => event.target.select());
  };

  const handleChange = (event) => {
    const nuevoTexto = event.target.value;
    setTexto(nuevoTexto);
    onChange(parsearNumero(nuevoTexto));
  };

  const handleBlur = () => {
    setEnfocado(false);
    const valor = parsearNumero(texto);
    setTexto(formatearNumero(valor, decimales));
    onChange(valor);
  };

  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      value={texto}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
      className={className}
    />
  );
}
