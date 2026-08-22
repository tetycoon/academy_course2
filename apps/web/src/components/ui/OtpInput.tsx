import { useRef } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const OTP_LENGTH = 6;

export function OtpInput({
  length = OTP_LENGTH,
  value,
  onChange,
  disabled = false,
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const focusInput = (index: number) => {
    const input = inputRefs.current[index];
    if (input) {
      input.focus();
      input.select();
    }
  };

  const handleChange = (index: number, digit: string) => {
    const sanitized = digit.replace(/\D/g, '');
    if (!sanitized) {
      return;
    }

    const next = value.slice(0, index) + sanitized + value.slice(index + 1);
    onChange(next.slice(0, length));

    if (index < length - 1) {
      focusInput(index + 1);
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const next = value.slice(0, index) + value.slice(index + 1);
      onChange(next);
      if (index > 0) {
        focusInput(index - 1);
      }
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (pasted) {
      onChange(pasted.slice(0, length));
      focusInput(Math.min(pasted.length, length - 1));
    }
  };

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-2.5">
      {Array.from({ length }).map((_, index) => {
        const filled = Boolean(value[index]);
        return (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Digit ${index + 1} of ${length}`}
            maxLength={2}
            value={value[index] ?? ''}
            disabled={disabled}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            className={`h-14 w-11 rounded-card border bg-white text-center text-xl font-bold tabular-nums text-slate-900 shadow-soft transition-all duration-200 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:bg-slate-50 sm:w-12 ${
              filled ? 'border-brand-300 shadow-[0_0_0_3px_rgba(37,99,235,0.06)]' : 'border-slate-200'
            }`}
          />
        );
      })}
    </div>
  );
}
