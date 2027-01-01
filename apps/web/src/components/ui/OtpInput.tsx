import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, KeyboardEvent } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface OtpInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  /** Also drives the settled/dimmed look while a verification request is in flight. */
  disabled?: boolean;
  /** Flip true right after a failed verification attempt (e.g. `mutation.isError`) — triggers a one-shot shake. */
  error?: boolean;
  /** True right after a successful verification (e.g. `mutation.isSuccess`) — collapses the boxes into a brief confirmation. */
  success?: boolean;
}

const OTP_LENGTH = 6;

/** The same eased curve used for the hero and step transitions elsewhere in this app — kept identical here for a consistent motion language. */
const EASE = [0.16, 1, 0.3, 1] as const;
const ENTRANCE_STAGGER_S = 0.045;
const PASTE_STAGGER_S = 0.035;
const ERROR_FLASH_MS = 500;

/**
 * How long the success confirmation holds on screen before a caller should
 * navigate/transition away — long enough for the collapse-in animation
 * below to actually be seen, short enough not to stall the user.
 */
export const OTP_SUCCESS_HOLD_MS = 480;

export function OtpInput({
  length = OTP_LENGTH,
  value,
  onChange,
  disabled = false,
  error = false,
  success = false,
}: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const reducedMotion = useReducedMotion();
  const shakeControls = useAnimationControls();
  const wasErrored = useRef(false);
  const pastedRef = useRef(false);
  const [flashError, setFlashError] = useState(false);

  useEffect(() => {
    let timeoutId: number | undefined;
    if (error && !wasErrored.current) {
      setFlashError(true);
      if (!reducedMotion) {
        shakeControls.start({ x: [0, -5, 5, -3, 0], transition: { duration: 0.35, ease: 'easeInOut' } });
      }
      timeoutId = window.setTimeout(() => setFlashError(false), ERROR_FLASH_MS);
    }
    wasErrored.current = error;
    return () => {
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [error, reducedMotion, shakeControls]);

  const focusInput = (index: number) => {
    const input = inputRefs.current[index];
    if (input) {
      input.focus();
      input.select();
    }
  };

  // The cursor should land in the first box the moment this step appears —
  // otherwise the user has to click in before they can start typing the code.
  useEffect(() => {
    if (!success) {
      focusInput(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (index: number, digit: string) => {
    const sanitized = digit.replace(/\D/g, '').slice(-1);
    if (!sanitized) {
      return;
    }
    pastedRef.current = false;

    const next = value.slice(0, index) + sanitized + value.slice(index + 1);
    onChange(next.slice(0, length));

    if (index < length - 1) {
      focusInput(index + 1);
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Backspace' && event.key !== 'Delete') {
      return;
    }
    event.preventDefault();
    pastedRef.current = false;

    if (value[index]) {
      // Box has a digit — clear just this one (its exit animation plays the reverse pop) and stay put.
      const next = value.slice(0, index) + value.slice(index + 1);
      onChange(next);
    } else if (index > 0) {
      // Box is already empty — move back instead.
      focusInput(index - 1);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '');
    if (pasted) {
      pastedRef.current = true;
      onChange(pasted.slice(0, length));
      focusInput(Math.min(pasted.length, length - 1));
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {success ? (
        <motion.div
          key="success"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.24, ease: EASE }}
          className="flex items-center justify-center gap-2.5 py-2"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
            <Icon name="check-circle" size={22} />
          </span>
          <span className="text-sm font-semibold text-emerald-700">Verified</span>
        </motion.div>
      ) : (
        <motion.div
          key="boxes"
          initial={reducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? undefined : { opacity: 0, scale: 0.97, transition: { duration: 0.16 } }}
        >
          <motion.div
            animate={shakeControls}
            className={`flex items-center justify-center gap-2 transition-opacity duration-200 sm:gap-2.5 ${
              disabled ? 'opacity-80' : ''
            }`}
          >
            {Array.from({ length }).map((_, index) => {
              const digit = value[index] ?? '';
              const filled = Boolean(digit);
              const staggerDelay = reducedMotion
                ? 0
                : (pastedRef.current ? index * PASTE_STAGGER_S : index * ENTRANCE_STAGGER_S);

              return (
                <motion.div
                  key={index}
                  className="relative"
                  initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.26, delay: staggerDelay, ease: EASE }}
                >
                  <input
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    aria-label={`Digit ${index + 1} of ${length}`}
                    maxLength={1}
                    value={digit}
                    disabled={disabled}
                    onChange={(event) => handleChange(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onPaste={handlePaste}
                    className={`h-14 w-11 rounded-card border bg-white text-center text-xl font-bold tabular-nums text-transparent caret-brand-600 shadow-soft transition-all duration-200 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10 disabled:bg-slate-50 sm:w-12 ${
                      reducedMotion ? '' : 'focus:scale-[1.03]'
                    } ${
                      flashError
                        ? 'border-red-400 ring-4 ring-red-500/15'
                        : filled
                          ? 'border-brand-300 shadow-[0_0_0_3px_rgba(37,99,235,0.06)]'
                          : 'border-slate-200'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center text-xl font-bold tabular-nums text-slate-900"
                  >
                    <AnimatePresence mode="popLayout" initial={false}>
                      {filled && (
                        <motion.span
                          key={digit}
                          initial={reducedMotion ? false : { opacity: 0, scale: 0.75, y: 4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={reducedMotion ? undefined : { opacity: 0, scale: 0.75, y: -4 }}
                          transition={{ duration: 0.16, ease: EASE }}
                        >
                          {digit}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
