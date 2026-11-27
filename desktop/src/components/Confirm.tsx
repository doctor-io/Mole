import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Sheet-style confirmation with a spring entrance. */
export function Confirm({
  title,
  children,
  confirmLabel,
  danger,
  icon,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  icon?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  // Portaled to <body>: animated (transformed) page ancestors would otherwise
  // trap position: fixed and the backdrop would cover only part of the window.
  return createPortal(
    <div className="modal-backdrop" onMouseDown={onCancel}>
      <div className="modal" role="alertdialog" aria-modal aria-labelledby="confirm-title" onMouseDown={(e) => e.stopPropagation()}>
        {icon && <div className={`modal-icon ${danger ? 'modal-icon-danger' : ''}`}>{icon}</div>}
        <h2 id="confirm-title">{title}</h2>
        <div className="muted modal-body">{children}</div>
        <div className="modal-actions">
          <button className="btn btn-block" onClick={onCancel} autoFocus>
            Cancel
          </button>
          <button className={`btn btn-block ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
