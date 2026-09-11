import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CountriesController } from './countries.controller';
import { ContactDetailsService } from '../../common/services/contact-details.service';

describe('CountriesController', () => {
  let controller: CountriesController;
  let contactDetailsService: ContactDetailsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CountriesController],
      providers: [ContactDetailsService],
    }).compile();

    controller = module.get<CountriesController>(CountriesController);
    contactDetailsService = module.get<ContactDetailsService>(ContactDetailsService);
  });

  it('should return supported countries with codes', () => {
    const result = controller.findAll();
    expect(result.length).toBeGreaterThan(200);
    expect(result).toContainEqual({ country: 'IN', countryCode: '+91' });
    expect(result).toContainEqual({ country: 'US', countryCode: '+1' });
  });

  it('should validate a correct Indian WhatsApp mobile number', () => {
    const result = controller.validateContact({ country: 'IN', mobile: '9876543210' });
    expect(result.valid).toBe(true);
    expect(result.nationalNumber).toBe('9876543210');
    expect(result.countryCode).toBe('+91');
  });

  it('should validate a correct international WhatsApp mobile number', () => {
    const result = controller.validateContact({ country: 'US', mobile: '+1 415 555 2671' });
    expect(result.valid).toBe(true);
    expect(result.countryCode).toBe('+1');
  });

  it('should reject an invalid WhatsApp number', () => {
    expect(() => controller.validateContact({ country: 'IN', mobile: '1234567890' })).toThrow(
      BadRequestException,
    );
  });

  it('should reject an empty WhatsApp number', () => {
    expect(() => controller.validateContact({ country: 'IN', mobile: '' })).toThrow(
      BadRequestException,
    );
  });

  it('should reject an unsupported or invalid country', () => {
    expect(() => controller.validateContact({ country: 'ZZ', mobile: '9876543210' })).toThrow(
      BadRequestException,
    );
  });
});
