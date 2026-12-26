import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from './Button';

export function ModalFrame({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  function handleBackdropClick(e: MouseEvent<HTMLDialogElement>) {
    if (e.target === e.currentTarget) onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={handleBackdropClick}
      aria-label={title}
      className="espyro-dialog m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-tile bg-surface p-0 text-body shadow-overlay open:flex"
    >
      <div className="flex items-center justify-between gap-3 px-6 pt-5">
        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-hangar">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="key grid size-11 shrink-0 place-items-center rounded-full bg-strip text-hangar"
        >
          <X className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}

export interface ConfirmRequest {
  title: string;
  body: ReactNode;
  confirmLabel: string;
  /** Red confirm button, for archiving and deleting */
  danger?: boolean;
  onConfirm: () => void;
}

/** Replaces window.confirm(). Open while `request` is set; the caller clears it in `onClose`. */
export function ConfirmDialog({
  request,
  pending = false,
  onClose,
}: {
  request: ConfirmRequest | null;
  pending?: boolean;
  onClose: () => void;
}) {
  // The last request stays rendered, so the box does not collapse while it fades out
  const last = useRef(request);
  if (request) last.current = request;
  const shown = last.current;

  return (
    <ModalFrame open={request !== null} title={shown?.title ?? ''} onClose={onClose}>
      {shown && (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed break-words text-body">{shown.body}</p>
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose} disabled={pending}>
              Batal
            </Button>
            <Button variant={shown.danger ? 'danger' : 'secondary'} loading={pending} onClick={shown.onConfirm}>
              {shown.confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}
