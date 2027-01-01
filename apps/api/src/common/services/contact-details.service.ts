import { BadRequestException, Injectable } from '@nestjs/common';
// The "/max" metadata is required, not optional. The default bundle validates
// length only, so it happily accepts 1234567890 as an Indian number even though
// that is a landline range — the brief explicitly requires invalid Indian
// numbers to be rejected. Full metadata also exposes the line type, which is
// what lets a WhatsApp number be required to be a mobile. Bundle size is
// irrelevant here: this runs on the server, not in the browser.
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/max';

export interface NormalisedContact {
  /** ISO 3166-1 alpha-2, upper case. */
  country: CountryCode;
  /** Dialling code including the leading "+". */
  countryCode: string;
  /** National number, digits only, no dialling code. */
  nationalNumber: string;
  /** Full E.164 form, for display and messaging. */
  e164: string;
}

/** The business is India-based; every account that predates international
 *  sign-up is treated as Indian. */
export const DEFAULT_COUNTRY: CountryCode = 'IN';

/**
 * The single authority on what a valid country and WhatsApp number are.
 *
 * Validation lives here, on the server, rather than being duplicated in the
 * browser: the frontend shows immediate feedback but is never the rule. A
 * request that reaches this service with a bad number is rejected no matter
 * what the page did.
 *
 * Per-country rules come from libphonenumber-js rather than hand-written
 * regular expressions. The previous implementation hard-coded India's
 * ten-digit rule for every country, which made registration from anywhere else
 * impossible; a maintained metadata library is the only realistic way to know
 * that a German mobile is 10–11 digits and a Singaporean one is 8.
 */
@Injectable()
export class ContactDetailsService {
  /** Countries the platform will accept, with their dialling codes. */
  supportedCountries(): Array<{ country: string; countryCode: string }> {
    return getCountries()
      .map((country) => ({
        country,
        countryCode: `+${getCountryCallingCode(country)}`,
      }))
      .sort((a, b) => a.country.localeCompare(b.country));
  }

  isSupportedCountry(country: string | null | undefined): country is CountryCode {
    if (!country) return false;
    return (getCountries() as string[]).includes(country.toUpperCase());
  }

  /**
   * Validates a number against the rules of its own country and returns it in a
   * canonical shape. Throws `BadRequestException` when the number could not
   * belong to that country — so an invalid number is never persisted.
   */
  normalise(rawNumber: string, rawCountry?: string | null): NormalisedContact {
    const country = (rawCountry ?? DEFAULT_COUNTRY).toUpperCase();

    if (!this.isSupportedCountry(country)) {
      throw new BadRequestException('Select a valid country');
    }

    const trimmed = (rawNumber ?? '').trim();
    if (!trimmed) {
      throw new BadRequestException('WhatsApp number is required');
    }

    // Accept what a person actually types: spaces, dashes, brackets, and the
    // dialling code either present or not.
    const parsed = parsePhoneNumberFromString(trimmed, country as CountryCode);

    if (!parsed || !parsed.isValid()) {
      throw new BadRequestException(
        `Enter a valid WhatsApp number for the selected country (${country})`,
      );
    }

    // A number typed with a different dialling code than the chosen country is
    // a mismatch the user needs to resolve, not something to silently accept.
    if (parsed.country && parsed.country !== country) {
      throw new BadRequestException(
        'The WhatsApp number does not match the selected country',
      );
    }

    // WhatsApp only works on a mobile line. Some countries share one range
    // between landlines and mobiles and report FIXED_LINE_OR_MOBILE; those are
    // allowed, because refusing them would block legitimate numbers.
    const lineType = parsed.getType();
    if (lineType && lineType !== 'MOBILE' && lineType !== 'FIXED_LINE_OR_MOBILE') {
      throw new BadRequestException(
        'Enter a mobile number — WhatsApp cannot be used on a landline',
      );
    }

    return {
      country: country as CountryCode,
      countryCode: `+${parsed.countryCallingCode}`,
      nationalNumber: parsed.nationalNumber,
      e164: parsed.number,
    };
  }

  /** True when the customer is outside India, which is what decides whether a
   *  convenience fee applies. */
  isInternational(country: string | null | undefined): boolean {
    const resolved = (country ?? DEFAULT_COUNTRY).toUpperCase();
    return resolved !== DEFAULT_COUNTRY;
  }
}
