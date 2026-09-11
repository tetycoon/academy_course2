import { useMemo } from 'react';
import { useSupportedCountries, dialCodeFor } from '@/hooks/use-countries';

interface WhatsAppFieldProps {
  country: string;
  whatsappNumber: string;
  onCountryChange: (country: string) => void;
  onNumberChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  /** Compact styling for the narrower checkout and modal forms. */
  compact?: boolean;
  error?: string | null;
}

const regionNames =
  typeof Intl !== 'undefined' && 'DisplayNames' in Intl
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

function getCountryName(countryCode: string): string {
  try {
    return regionNames?.of(countryCode) ?? countryCode;
  } catch {
    return countryCode;
  }
}

/**
 * Country selector plus WhatsApp number, used everywhere a number is collected
 * — registration, checkout and the student profile — so the three stay
 * consistent and only need changing in one place.
 *
 * Displays full country name and dialling code (e.g. "India (+91)").
 * The number is validated server-side by ContactDetailsService, which is
 * the single authority on mobile number rules across all countries.
 */
export function WhatsAppField({
  country,
  whatsappNumber,
  onCountryChange,
  onNumberChange,
  disabled = false,
  required = false,
  compact = false,
  error,
}: WhatsAppFieldProps) {
  const { data: countries, isLoading } = useSupportedCountries();
  const dialCode = dialCodeFor(countries, country);

  const sortedCountries = useMemo(() => {
    if (!countries) return [];
    return [...countries].sort((a, b) => {
      // Keep India at the top for domestic learners, sort others alphabetically by name
      if (a.country === 'IN') return -1;
      if (b.country === 'IN') return 1;
      const nameA = getCountryName(a.country);
      const nameB = getCountryName(b.country);
      return nameA.localeCompare(nameB);
    });
  }, [countries]);

  const inputClass = compact
    ? 'w-full rounded-soft border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500'
    : 'w-full rounded-panel border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="country" className="input-label">
          Country {required && <span className="text-red-500">*</span>}
        </label>
        <select
          id="country"
          value={country}
          disabled={disabled || isLoading}
          onChange={(event) => onCountryChange(event.target.value)}
          className={inputClass}
        >
          {isLoading && <option value={country}>Loading…</option>}
          {sortedCountries.map((entry) => {
            const countryName = getCountryName(entry.country);
            return (
              <option key={entry.country} value={entry.country}>
                {countryName} ({entry.countryCode})
              </option>
            );
          })}
        </select>
      </div>

      <div>
        <label htmlFor="whatsapp" className="input-label">
          WhatsApp Number {required && <span className="text-red-500">*</span>}
        </label>
        <div className="flex items-stretch gap-2">
          <span className="flex shrink-0 items-center rounded-panel border border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600">
            {dialCode || '+—'}
          </span>
          <input
            id="whatsapp"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={whatsappNumber}
            disabled={disabled}
            required={required}
            placeholder={country === 'IN' ? '9876543210' : 'National number'}
            // Keep only characters that can legitimately appear as someone
            // types; the real rule is applied server-side.
            onChange={(event) => onNumberChange(event.target.value.replace(/[^\d\s-]/g, ''))}
            className={inputClass}
          />
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Enter the number without the country code. We use this for course updates on WhatsApp.
        </p>
        {error && <p className="mt-1 text-xs font-medium text-red-600">{error}</p>}
      </div>
    </div>
  );
}
