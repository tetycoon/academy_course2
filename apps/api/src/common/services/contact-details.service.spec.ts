import { BadRequestException } from '@nestjs/common';
import { ContactDetailsService } from './contact-details.service';

/**
 * The previous rule was a single hard-coded Indian pattern applied to everyone,
 * which made registration from any other country impossible. These tests pin
 * both halves of the fix: India keeps its exact rule, and other countries are
 * judged by their own.
 */
describe('ContactDetailsService', () => {
  let service: ContactDetailsService;

  beforeEach(() => {
    service = new ContactDetailsService();
  });

  describe('India', () => {
    it('accepts the ten-digit number from the brief', () => {
      const result = service.normalise('9876543210', 'IN');

      expect(result).toMatchObject({
        country: 'IN',
        countryCode: '+91',
        nationalNumber: '9876543210',
        e164: '+919876543210',
      });
    });

    it('accepts the same number typed with the dialling code or spacing', () => {
      for (const input of ['+91 98765 43210', '+919876543210', '98765-43210']) {
        expect(service.normalise(input, 'IN').nationalNumber).toBe('9876543210');
      }
    });

    it.each([
      ['too short', '98765'],
      ['too long', '98765432101'],
      ['invalid leading digit', '1234567890'],
      ['letters', '98765abcde'],
    ])('rejects an invalid Indian number (%s)', (_label, input) => {
      expect(() => service.normalise(input, 'IN')).toThrow(BadRequestException);
    });

    it('defaults to India when no country is supplied', () => {
      // Every account predating international sign-up is Indian.
      expect(service.normalise('9876543210').country).toBe('IN');
    });
  });

  describe('other countries', () => {
    it('does not apply the Indian ten-digit rule elsewhere', () => {
      // Eight digits — valid in Singapore, invalid in India.
      const singapore = service.normalise('81234567', 'SG');
      expect(singapore.countryCode).toBe('+65');
      expect(singapore.nationalNumber).toBe('81234567');

      expect(() => service.normalise('81234567', 'IN')).toThrow(BadRequestException);
    });

    it.each([
      ['US', '2015550123', '+1'],
      ['GB', '7400123456', '+44'],
      ['AE', '501234567', '+971'],
    ])('validates %s numbers against their own rules', (country, number, dialling) => {
      const result = service.normalise(number, country);
      expect(result.country).toBe(country);
      expect(result.countryCode).toBe(dialling);
    });

    it('rejects a number that belongs to a different country than selected', () => {
      // An Indian number submitted while "United States" is selected is a
      // mismatch the person needs to resolve, not something to quietly accept.
      expect(() => service.normalise('+919876543210', 'US')).toThrow(BadRequestException);
    });

    it('rejects an unknown country', () => {
      expect(() => service.normalise('9876543210', 'ZZ')).toThrow(BadRequestException);
    });

    it('rejects an empty number', () => {
      expect(() => service.normalise('   ', 'IN')).toThrow(BadRequestException);
    });
  });

  describe('convenience-fee eligibility', () => {
    it('treats India as domestic', () => {
      expect(service.isInternational('IN')).toBe(false);
    });

    it('treats a missing country as domestic so existing customers are never surcharged', () => {
      expect(service.isInternational(null)).toBe(false);
      expect(service.isInternational(undefined)).toBe(false);
    });

    it('treats anywhere else as international', () => {
      expect(service.isInternational('US')).toBe(true);
      expect(service.isInternational('gb')).toBe(true);
    });
  });

  describe('supported countries', () => {
    it('offers India with its dialling code', () => {
      const countries = service.supportedCountries();
      expect(countries).toContainEqual({ country: 'IN', countryCode: '+91' });
    });

    it('returns a sorted, non-trivial list', () => {
      const countries = service.supportedCountries();
      expect(countries.length).toBeGreaterThan(200);
      const names = countries.map((c) => c.country);
      expect(names).toEqual([...names].sort());
    });
  });
});
