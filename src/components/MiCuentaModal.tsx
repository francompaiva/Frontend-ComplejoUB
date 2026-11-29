import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useComplejo } from '../context/ComplejoContext';
import { authApi } from '../api/endpoints';

/** Datos de contacto y contraseña de la cuenta, disponible para todos los perfiles. */
export const MiCuentaModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentUser, setCurrentUser } = useComplejo();
  const [nombre, setNombre] = useState(currentUser?.nombre ?? '');
  const [telefono, setTelefono] = useState(currentUser?.telefono ?? '');
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ texto: string; ok: boolean } | null>(null);

  const ejecutar = async (accion: () => Promise<string>) => {
    if (guardando) return;
    setGuardando(true);
    setMensaje(null);
    try {
      setMensaje({ texto: await accion(), ok: true });
    } catch (e) {
      setMensaje({ texto: e instanceof Error ? e.message : 'No se pudo guardar.', ok: false });
    } finally {
      setGuardando(false);
    }
  };

  const guardarDatos = (e: React.FormEvent) => {
    e.preventDefault();
    void ejecutar(async () => {
      const perfil: any = await authApi.actualizarPerfil({ nombre, telefono });
      const usuario = { ...currentUser!, ...perfil };
      setCurrentUser(usuario);
      localStorage.setItem('complejo_user', JSON.stringify(usuario));
      return 'Datos actualizados.';
    });
  };

  const guardarClave = (e: React.FormEvent) => {
    e.preventDefault();
    if (nueva !== repetida) {
      setMensaje({ texto: 'Las contraseñas nuevas no coinciden.', ok: false });
      return;
    }
    void ejecutar(async () => {
      await authApi.cambiarContrasena(actual, nueva);
      setActual('');
      setNueva('');
      setRepetida('');
      return 'Contraseña actualizada.';
    });
  };

  return createPortal(
    <div className="ub-modal-backdrop" onClick={(e) => e.target === e.currentTarget && !guardando && onClose()}>
      <div className="ub-modal-panel ub-modal-form ub-account" role="dialog" aria-modal="true" aria-labelledby="cuenta-titulo">
        <h3 id="cuenta-titulo">Mi cuenta</h3>
        <p>{currentUser?.email} · {currentUser?.rol === 'Arbitro' ? 'Árbitro' : currentUser?.rol}</p>
        {mensaje && <p className={mensaje.ok ? 'ub-form-ok' : 'ub-form-error'} role="status">{mensaje.texto}</p>}

        <form onSubmit={guardarDatos}>
          <h4>Datos de contacto</h4>
          <label className="ub-field">
            <span className="ub-field__label">Nombre y apellido</span>
            <input className="ub-input" required minLength={3} maxLength={100} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </label>
          <label className="ub-field">
            <span className="ub-field__label">Teléfono</span>
            <input className="ub-input" type="tel" maxLength={30} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          </label>
          <button type="submit" className="ub-button ub-button--secondary" disabled={guardando}>Guardar datos</button>
        </form>

        <form onSubmit={guardarClave}>
          <h4>Cambiar contraseña</h4>
          <input className="ub-input" type="text" name="username" autoComplete="username" value={currentUser?.email ?? ''} readOnly hidden />
          <label className="ub-field">
            <span className="ub-field__label">Contraseña actual</span>
            <input className="ub-input" type="password" required autoComplete="current-password" value={actual} onChange={(e) => setActual(e.target.value)} />
          </label>
          <label className="ub-field">
            <span className="ub-field__label">Contraseña nueva (mínimo 6 caracteres)</span>
            <input className="ub-input" type="password" required minLength={6} maxLength={72} autoComplete="new-password" value={nueva} onChange={(e) => setNueva(e.target.value)} />
          </label>
          <label className="ub-field">
            <span className="ub-field__label">Repetir contraseña nueva</span>
            <input className="ub-input" type="password" required minLength={6} maxLength={72} autoComplete="new-password" value={repetida} onChange={(e) => setRepetida(e.target.value)} />
          </label>
          <button type="submit" className="ub-button ub-button--primary" disabled={guardando}>Cambiar contraseña</button>
        </form>

        <div className="ub-modal-form__actions">
          <button type="button" className="ub-button ub-button--secondary" onClick={onClose} disabled={guardando}>Cerrar</button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default MiCuentaModal;
