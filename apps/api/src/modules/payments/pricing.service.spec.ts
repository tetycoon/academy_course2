import { Prisma } from '@prisma/client';
import { PricingService } from './pricing.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ContactDetailsService } from '../../common/services/contact-details.service';

/**
 * Pricing rules from the brief:
 *   Indian customer  → ₹4,999 + ₹0     = ₹4,999
 *   Foreign customer → ₹4,999 + ₹1,000 = ₹5,999
 *
 * And critically: the total is decided here, never by the browser.
 */
describe('PricingService', () => {
  const COURSE = 'course-1';
  const PLAN = 'plan-1';

  let service: PricingService;
  let prisma: {
    course: { findFirst: jest.Mock };
    coursePlan: { findUnique: jest.Mock };
    customer: { findFirst: jest.Mock };
    courseBundle: { findFirst: jest.Mock };
    courseBundleItem: { count: jest.Mock };
  };

  const givenPlan = (price: string, fee: string) => {
    prisma.course.findFirst.mockResolvedValue({ id: COURSE });
    prisma.coursePlan.findUnique.mockResolvedValue({
      courseId: COURSE,
      price: new Prisma.Decimal(price),
      conventionalFee: new Prisma.Decimal(fee),
    });
  };

  beforeEach(() => {
    prisma = {
      course: { findFirst: jest.fn() },
      coursePlan: { findUnique: jest.fn() },
      customer: { findFirst: jest.fn().mockResolvedValue(null) },
      courseBundle: { findFirst: jest.fn() },
      courseBundleItem: { count: jest.fn().mockResolvedValue(2) },
    };

    service = new PricingService(
      prisma as unknown as PrismaService,
      new ContactDetailsService(),
    );
  });

  describe('the brief\'s worked example', () => {
    beforeEach(() => givenPlan('4999', '1000'));

    it('charges an Indian customer the course price only', async () => {
      const quote = await service.quoteCoursePlan(COURSE, PLAN, 'IN');

      expect(quote).toMatchObject({
        coursePrice: 4999,
        conventionalFee: 0,
        total: 4999,
        isInternational: false,
      });
    });

    it('adds the convenience fee for a customer outside India', async () => {
      const quote = await service.quoteCoursePlan(COURSE, PLAN, 'US');

      expect(quote).toMatchObject({
        coursePrice: 4999,
        conventionalFee: 1000,
        total: 5999,
        isInternational: true,
      });
    });

    it('leaves the course price itself identical in both cases', async () => {
      const domestic = await service.quoteCoursePlan(COURSE, PLAN, 'IN');
      const abroad = await service.quoteCoursePlan(COURSE, PLAN, 'GB');

      expect(domestic.coursePrice).toBe(abroad.coursePrice);
    });
  });

  it('adds nothing when the plan has no convenience fee, even abroad', async () => {
    givenPlan('4999', '0');

    const quote = await service.quoteCoursePlan(COURSE, PLAN, 'US');

    expect(quote.conventionalFee).toBe(0);
    expect(quote.total).toBe(4999);
  });

  it('handles fractional amounts without floating-point drift', async () => {
    givenPlan('1999.99', '100.01');

    const quote = await service.quoteCoursePlan(COURSE, PLAN, 'AE');

    expect(quote.total).toBe(2100);
  });

  describe('which country applies', () => {
    it('uses a registered customer\'s stored country', async () => {
      prisma.customer.findFirst.mockResolvedValue({ country: 'US' });

      expect(await service.resolveCountry('someone@example.com', 'IN')).toBe('US');
    });

    it('ignores a submitted country that contradicts the registered one', async () => {
      // A foreign customer editing the request to claim "IN" must not escape
      // the fee — the stored country wins.
      prisma.customer.findFirst.mockResolvedValue({ country: 'US' });

      const country = await service.resolveCountry('someone@example.com', 'IN');
      const quote = await (async () => {
        givenPlan('4999', '1000');
        return service.quoteCoursePlan(COURSE, PLAN, country);
      })();

      expect(quote.total).toBe(5999);
    });

    it('falls back to the submitted country for a brand-new buyer', async () => {
      prisma.customer.findFirst.mockResolvedValue(null);

      expect(await service.resolveCountry('new@example.com', 'GB')).toBe('GB');
    });

    it('defaults to India when nothing is known', async () => {
      // Never surcharge someone whose country we cannot establish.
      expect(await service.resolveCountry(null, null)).toBe('IN');
      expect(await service.resolveCountry('new@example.com', 'ZZ')).toBe('IN');
    });
  });

  describe('bundles', () => {
    it('prices a bundle at its offer price with no convenience fee', async () => {
      prisma.courseBundle.findFirst.mockResolvedValue({
        id: 'bundle-1',
        offerPrice: new Prisma.Decimal('12000'),
      });

      const quote = await service.quoteBundle('bundle-1', 'US');

      expect(quote).toMatchObject({
        coursePrice: 12000,
        conventionalFee: 0,
        total: 12000,
      });
    });
  });
});
