import type { InputHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from '@/components/ui/Icon';

interface IconFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'className'> {
  id: string;
  label: string;
  icon: IconName;
  value: string;
  onChange: (value: string) => void;
  /** Rendered inside the field on the right, e.g. a show/hide password toggle. */
  rightAction?: ReactNode;
}

/**
 * A labelled text input with a leading icon — the shared shape for every
 * auth-form field, so email/password/OTP-email fields all read as one
 * consistent, considered form instead of plain bare `<input>`s.
 */
export function IconField({
  id,
  label,
  icon,
  value,
  onChange,
  rightAction,
  ...inputProps
}: IconFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="input-label">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
          <Icon name={icon} size={17} />
        </span>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`input-base py-3 pl-10 ${rightAction ? 'pr-10' : ''}`}
          {...inputProps}
        />
        {rightAction && (
          <span className="absolute inset-y-0 right-0 flex items-center pr-2">{rightAction}</span>
        )}
      </div>
    </div>
  );
}
