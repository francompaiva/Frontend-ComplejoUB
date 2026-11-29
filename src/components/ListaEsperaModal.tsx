
import React, { useEffect, useState } from 'react';
import { fechaCorta } from '../utils/dateUtils';
import './ListaEsperaModal.css';

export interface ListaEsperaModalProps {
  isOpen: boolean;
  courtName: string;
  date: string;
  time: string;
  onClose: () => void;
  onConfirm: () => Promise<number>;
}

export const ListaEsperaModal: React.FC<ListaEsperaModalProps> = ({
  isOpen,
  courtName,
  date,
  time,
  onClose,
  onConfirm
}) => {
  const [posicion, setPosicion] = useState(1);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Reinicia el formulario incluso si el cierre proviene del componente padre.
  useEffect(() => {
    if (!isOpen) {
      setSubmitted(false);
      setIsSubmitting(false);
      setSubmitError(null); 
    }
  }, [isOpen]);

  if (!isOpen) return null;


const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();

  if (isSubmitting) return;

  setIsSubmitting(true);
  setSubmitError(null);

  try {
    setPosicion(await onConfirm());
    setSubmitted(true);
  } catch (err: unknown) {
    setSubmitError(
      err instanceof Error
        ? err.message
        : 'No se pudo completar la inscripción. Intentá nuevamente.'
    );
  } finally {
    setIsSubmitting(false);
  }
};


const handleDone = () => {
  if (isSubmitting) return;

  setSubmitted(false);
  setSubmitError(null);
  onClose();
};

  return (
    <div
      className="ub-modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && handleDone()}
    >
      <div className="ub-modal-panel espera-modal__panel">
        {!submitted ? (
          <form onSubmit={handleSubmit} className="espera-modal__form">
            {/* Header */}
            <div className="espera-modal__heading">
              <div className="espera-modal__clock">
                ⏳
              </div>
              <div>
                <h3 className="espera-modal__title">Lista de Espera</h3>
                <p className="espera-modal__subtitle">Aviso de cupo liberado</p>
              </div>
            </div>

            {/* Slot Details Card */}
            <div className="espera-modal__slot">
              <div className="espera-modal__detail">
                <span className="espera-modal__muted">Cancha:</span>
                <span className="espera-modal__value">{courtName}</span>
              </div>
              <div className="espera-modal__detail">
                <span className="espera-modal__muted">Horario seleccionado:</span>
                <span className="espera-modal__accent">{fechaCorta(date)} · {time}</span>
              </div>
              <div className="espera-modal__detail">
                <span className="espera-modal__muted">Estado actual:</span>
                <span className="espera-modal__occupied">
                  Turno Ocupado
                </span>
              </div>
            </div>

            <p className="espera-modal__description">
              Si el turno se cancela y sos el primero de la lista, recibirás una notificación y tendrás 30 minutos de prioridad para abonar la seña y confirmar la reserva.
            </p>

            {submitError && (
              <p className="espera-modal__error" role="alert">
                {submitError}
              </p>
            )}

            {/* Action buttons */}
            <div className="espera-modal__actions">
              <button
                type="button"
                onClick={handleDone}
                className="espera-modal__action espera-modal__action--back"
              >
                Volver
              </button>
              <button
                disabled={isSubmitting}
                type="submit"
                className="espera-modal__action espera-modal__action--submit"
              >
               {isSubmitting ? 'Anotando...' : 'Anotarme'}
              </button>
            </div>
          </form>
        ) : (
          <div className="espera-modal__success">
            <div className="espera-modal__check">
              ✅
            </div>
            <h3 className="espera-modal__success-title">¡Anotado en Lista de Espera!</h3>
            <p className="espera-modal__success-text">
              Estás en el puesto {posicion} de la lista de espera.
            </p>
            <p className="espera-modal__success-note">
              Podés consultarla o cancelarla desde Mis Reservas.
            </p>
            <button
              type="button"
              onClick={handleDone}
              className="espera-modal__done"
            >
              Entendido
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ListaEsperaModal;
