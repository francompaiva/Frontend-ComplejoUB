import React from 'react';

interface Props {
  valor: number;
  onCambio: (valor: number) => void;
  max?: number;
  etiqueta: string;
  grande?: boolean;
}

/** Número con botones − y +, sin las flechas del navegador. */
export const Contador: React.FC<Props> = ({ valor, onCambio, max = 99, etiqueta, grande }) => {
  const fijar = (n: number) => onCambio(Math.min(max, Math.max(0, n)));
  return (
    <div className={`ub-counter${grande ? ' ub-counter--lg' : ''}${valor > 0 ? ' has-value' : ''}`}>
      <button type="button" onClick={() => fijar(valor - 1)} disabled={valor <= 0} aria-label={`Restar: ${etiqueta}`}>
        −
      </button>
      <input
        type="text"
        inputMode="numeric"
        value={valor}
        aria-label={etiqueta}
        onFocus={(e) => e.target.select()}
        onChange={(e) => fijar(parseInt(e.target.value.replace(/\D/g, '').slice(0, 2), 10) || 0)}
      />
      <button type="button" onClick={() => fijar(valor + 1)} disabled={valor >= max} aria-label={`Sumar: ${etiqueta}`}>
        +
      </button>
    </div>
  );
};

export default Contador;
