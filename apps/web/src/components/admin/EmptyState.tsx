import { Icon, type IconName } from '@/components/ui/Icon';

interface EmptyStateProps {
  title?: string;
  message?: string;
  /** Number of table columns to span. */
  colSpan: number;
  icon?: IconName;
}

/** Empty row rendered inside an admin table body. */
export function EmptyState({
  title = 'Nothing here yet',
  message,
  colSpan,
  icon = 'layers',
}: EmptyStateProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-5 py-14 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-panel bg-slate-50 text-slate-300">
          <Icon name={icon} size={22} />
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-700">{title}</p>
        {message && <p className="mt-1 text-sm text-slate-500">{message}</p>}
      </td>
    </tr>
  );
}
