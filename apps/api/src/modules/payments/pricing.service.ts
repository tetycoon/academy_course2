import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CourseStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ContactDetailsService,
  DEFAULT_COUNTRY,
} from '../../common/services/contact-details.service';

export interface PriceQuote {
  currency: 'INR';
  /** The course price, identical for every customer worldwide. */
  coursePrice: number;
  /** Flat surcharge for customers outside India; 0 domestically. */
  conventionalFee: number;
  /** What the customer actually pays. */
  total: number;
  country: string;
  isInternational: boolean;
}

/**
 * The single authority on what a purchase costs.
 *
 * Every path that needs a price — the checkout preview, Razorpay order
 * creation, the stored Payment row — goes through this service, so the figure
 * shown to a customer and the figure they are charged cannot drift apart. The
 * browser never supplies an amount: it is always recomputed here from the plan
 * in the database and the customer's registered country, so editing the page in
 * developer tools changes nothing about what Razorpay is asked for.
 */
@Injectable()
export class PricingService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly contactDetailsService: ContactDetailsService,
  ) {}

  /**
   * Resolves which country's pricing applies.
   *
   * A registered customer's stored country always wins — it was verified at
   * sign-up and cannot be changed by the checkout payload. Only a brand-new
   * buyer, who has no record yet, falls back to what the form supplied. IP
   * address is deliberately never consulted: it changes with travel and VPNs
   * and would misprice honest customers.
   */
  async resolveCountry(email?: string | null, submittedCountry?: string | null): Promise<string> {
    if (email) {
      const customer = await this.prismaService.customer.findFirst({
        where: { email: email.toLowerCase().trim(), deletedAt: null },
        select: { country: true },
      });

      if (customer?.country) {
        return customer.country.toUpperCase();
      }
    }

    if (submittedCountry && this.contactDetailsService.isSupportedCountry(submittedCountry)) {
      return submittedCountry.toUpperCase();
    }

    return DEFAULT_COUNTRY;
  }

  /** Price for a single course plan, including any convenience fee. */
  async quoteCoursePlan(courseId: string, planId: string, country: string): Promise<PriceQuote> {
    const course = await this.prismaService.course.findFirst({
      where: { id: courseId, status: CourseStatus.PUBLISHED, deletedAt: null },
      select: { id: true },
    });

    if (!course) {
      throw new NotFoundException('Course not found or not published');
    }

    const plan = await this.prismaService.coursePlan.findUnique({
      where: { id: planId },
      select: { courseId: true, price: true, conventionalFee: true },
    });

    if (!plan || plan.courseId !== courseId) {
      throw new BadRequestException('Plan not found for this course');
    }

    return this.build(plan.price, plan.conventionalFee, country);
  }

  /**
   * Price for a bundle.
   *
   * Bundles carry no convenience fee: the brief defines the fee on a course's
   * pricing plan only, and inventing a bundle rule would mean charging an
   * amount the client never specified.
   */
  async quoteBundle(bundleId: string, country: string): Promise<PriceQuote> {
    const bundle = await this.prismaService.courseBundle.findFirst({
      where: { id: bundleId, status: CourseStatus.PUBLISHED, deletedAt: null },
      select: { id: true, offerPrice: true },
    });

    if (!bundle) {
      throw new NotFoundException('Bundle not found or not published');
    }

    const validItemCount = await this.prismaService.courseBundleItem.count({
      where: {
        bundleId: bundle.id,
        course: { deletedAt: null, status: CourseStatus.PUBLISHED },
      },
    });

    if (!validItemCount) {
      throw new BadRequestException('This bundle is currently unavailable');
    }

    return this.build(bundle.offerPrice, new Prisma.Decimal(0), country);
  }

  private build(
    price: Prisma.Decimal,
    conventionalFee: Prisma.Decimal,
    country: string,
  ): PriceQuote {
    const isInternational = this.contactDetailsService.isInternational(country);
    const coursePrice = Number(price);
    // The surcharge exists only for customers outside India, and a plan with a
    // zero fee adds nothing even for them.
    const fee = isInternational ? Number(conventionalFee) : 0;

    return {
      currency: 'INR',
      coursePrice: this.round(coursePrice),
      conventionalFee: this.round(fee),
      total: this.round(coursePrice + fee),
      country: (country ?? DEFAULT_COUNTRY).toUpperCase(),
      isInternational,
    };
  }

  /** Money is handled to two decimals; floating point noise is not a price. */
  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
