const STATUS_STYLES: Record<string, string> = {
  // generic
  active: 'bg-green-100 text-green-700',
  completed: 'bg-emerald-100 text-emerald-700',
  live: 'bg-red-100 text-red-700',
  published: 'bg-blue-100 text-blue-700',
  draft: 'bg-slate-100 text-slate-600',
  archived: 'bg-slate-100 text-slate-500',
  cancelled: 'bg-red-100 text-red-700',
  failed: 'bg-red-100 text-red-700',
  refunded: 'bg-amber-100 text-amber-700',
  created: 'bg-slate-100 text-slate-600',
  captured: 'bg-green-100 text-green-700',
  pending: 'bg-amber-100 text-amber-700',
  sent: 'bg-green-100 text-green-700',
  generated: 'bg-blue-100 text-blue-700',
  revoked: 'bg-red-100 text-red-700',
  scheduled: 'bg-indigo-100 text-indigo-700',
  otp: 'bg-purple-100 text-purple-700',
  payment: 'bg-green-100 text-green-700',
  enrollment: 'bg-blue-100 text-blue-700',
  session: 'bg-orange-100 text-orange-700',
  certificate: 'bg-teal-100 text-teal-700',
  new_course: 'bg-pink-100 text-pink-700',
  email: 'bg-sky-100 text-sky-700',
  whatsapp: 'bg-emerald-100 text-emerald-700',
  in_app: 'bg-violet-100 text-violet-700',
  pdf: 'bg-rose-100 text-rose-700',
  doc: 'bg-blue-100 text-blue-700',
  link: 'bg-cyan-100 text-cyan-700',
  zip: 'bg-amber-100 text-amber-700',
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const styles = STATUS_STYLES[status.toLowerCase()] ?? 'bg-slate-100 text-slate-600';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
