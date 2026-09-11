import { useQuery } from '@tanstack/react-query';
import { httpGet } from '@/lib/axios';
import type { SupportedCountry } from '@/types';

/**
 * Countries and dialling codes, served by the same backend service that
 * validates the number. Fetching rather than hard-coding a list keeps the
 * options a customer can choose and the rules their number is checked against
 * from drifting apart.
 */
export function useSupportedCountries() {
  return useQuery({
    queryKey: ['countries'],
    queryFn: () => httpGet<SupportedCountry[]>('/customers/countries'),
    // A fixed reference list — no reason to refetch during a session.
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

/** Dialling code for a country, for display next to the number field. */
export function dialCodeFor(
  countries: SupportedCountry[] | undefined,
  country: string,
): string {
  return countries?.find((entry) => entry.country === country)?.countryCode ?? '';
}
