import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  isPending?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Delete',
  isPending = false,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-panel bg-red-50 text-red-600">
          <Icon name="x" size={20} />
        </span>
        <p className="pt-1 text-sm leading-6 text-slate-600">{message}</p>
      </div>

      <div className="mt-7 flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="btn-secondary px-5 py-2.5"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isPending}
          className="btn-danger px-5 py-2.5"
        >
          {isPending ? 'Please wait…' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
