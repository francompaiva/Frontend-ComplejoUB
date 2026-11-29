import React, { useState } from 'react';
import { authApi } from '../api/endpoints';

/** Recuperación de contraseña con un código enviado por correo. */
export const RecuperarClave: React.FC<{ emailInicial: string; onVolver: () => void }> = ({ emailInicial, onVolver }) => {
  const [paso, setPaso] = useState<'email' | 'codigo' | 'listo'>('email');
  const [email, setEmail] = useState(emailInicial);
  const [codigo, setCodigo] = useState('');
  const [clave, setClave] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; ok: boolean } | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setMensaje(null);
    try {
      if (paso === 'email') {
        const r: any = await authApi.solicitarRecuperacion(email.trim());
        setMensaje({ texto: r.message, ok: true });
        setPaso('codigo');
      } else {
        const r: any = await authApi.restablecerContrasena(email.trim(), codigo, clave);
        setMensaje({ texto: r.message, ok: true });
        setPaso('listo');
      }
    } catch (err) {
      setMensaje({ texto: err instanceof Error ? err.message : 'No se pudo completar la operación.', ok: false });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className="login-form ub-recover" onSubmit={enviar}>
      <h2>Recuperar contraseña</h2>
      {mensaje && <p className={mensaje.ok ? 'ub-form-ok' : 'ub-form-error'} role="status">{mensaje.texto}</p>}

      {paso !== 'listo' && (
        <label className="ub-field">
          <span className="ub-field__label">Correo electrónico</span>
          <input className="ub-input" type="email" required disabled={paso === 'codigo'} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
      )}
      {paso === 'codigo' && (
        <>
          <label className="ub-field">
            <span className="ub-field__label">Código de 6 dígitos</span>
            <input className="ub-input" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} minLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
          </label>
          <label className="ub-field">
            <span className="ub-field__label">Contraseña nueva (mínimo 6 caracteres)</span>
            <input className="ub-input" type="password" autoComplete="new-password" required minLength={6} maxLength={72} value={clave} onChange={(e) => setClave(e.target.value)} />
          </label>
        </>
      )}
      {paso !== 'listo' && (
        <button type="submit" className="login-primary-button" disabled={enviando}>
          {enviando ? 'Enviando...' : paso === 'email' ? 'Enviar código' : 'Restablecer contraseña'}
        </button>
      )}
      <button type="button" className="ub-link" onClick={onVolver}>Volver al inicio de sesión</button>
    </form>
  );
};

export default RecuperarClave;
