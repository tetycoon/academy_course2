/**
 * Status pill shared by the admin console and the learner portal.
 * Every tone is a soft tinted surface with a matching dot, so a table of
 * statuses reads as one system rather than a bag of coloured chips.
 */
const STATUS_STYLES: Record<string, string> = {
  // generic
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  live: 'bg-red-50 text-red-700 ring-red-100',
  published: 'bg-blue-50 text-blue-700 ring-blue-100',
  draft: 'bg-slate-100 text-slate-600 ring-slate-200',
  archived: 'bg-slate-100 text-slate-500 ring-slate-200',
  cancelled: 'bg-red-50 text-red-700 ring-red-100',
  failed: 'bg-red-50 text-red-700 ring-red-100',
  refunded: 'bg-amber-50 text-amber-700 ring-amber-100',
  created: 'bg-slate-100 text-slate-600 ring-slate-200',
  captured: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  pending: 'bg-amber-50 text-amber-700 ring-amber-100',
  sent: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  generated: 'bg-blue-50 text-blue-700 ring-blue-100',
  revoked: 'bg-red-50 text-red-700 ring-red-100',
  scheduled: 'bg-indigo-50 text-indigo-700 ring-indigo-100',
  // notification types
  otp: 'bg-violet-50 text-violet-700 ring-violet-100',
  payment: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  enrollment: 'bg-blue-50 text-blue-700 ring-blue-100',
  session: 'bg-orange-50 text-orange-700 ring-orange-100',
  certificate: 'bg-teal-50 text-teal-700 ring-teal-100',
  new_course: 'bg-pink-50 text-pink-700 ring-pink-100',
  // channels
  email: 'bg-sky-50 text-sky-700 ring-sky-100',
  whatsapp: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  in_app: 'bg-violet-50 text-violet-700 ring-violet-100',
  // course content
  'free preview': 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  // file types
  pdf: 'bg-rose-50 text-rose-700 ring-rose-100',
  doc: 'bg-blue-50 text-blue-700 ring-blue-100',
  link: 'bg-cyan-50 text-cyan-700 ring-cyan-100',
  zip: 'bg-amber-50 text-amber-700 ring-amber-100',
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const styles =
    STATUS_STYLES[status.toLowerCase()] ?? 'bg-slate-100 text-slate-600 ring-slate-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${styles}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status.replace(/_/g, ' ').toLowerCase()}
    </span>
  );
}
