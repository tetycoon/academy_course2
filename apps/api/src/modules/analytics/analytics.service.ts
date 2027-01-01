import { Injectable, Logger } from '@nestjs/common';
import { PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(private prismaService: PrismaService) {}

  async dashboard() {
    const [
      customers,
      courses,
      trainers,
      activeEnrollments,
      completedEnrollments,
      certificates,
      capturedPayments,
      allEnrollments,
      recentEnrollments,
      recentPayments,
      todayStart,
    ] = await Promise.all([
      this.prismaService.customer.count({ where: { deletedAt: null } }),
      this.prismaService.course.count({ where: { deletedAt: null } }),
      this.prismaService.trainer.count({ where: { deletedAt: null } }),
      this.prismaService.enrollment.count({ where: { status: 'ACTIVE' } }),
      this.prismaService.enrollment.count({ where: { status: 'COMPLETED' } }),
      this.prismaService.certificate.count(),
      this.prismaService.payment.findMany({
        where: { status: PaymentStatus.CAPTURED },
        select: { amount: true, paidAt: true },
      }),
      this.prismaService.enrollment.count(),
      this.prismaService.enrollment.findMany({
        orderBy: { enrolledAt: 'desc' },
        take: 10,
        include: {
          customer: { select: { id: true, name: true } },
          course: { select: { id: true, title: true } },
        },
      }),
      this.prismaService.payment.findMany({
        where: { status: PaymentStatus.CAPTURED },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          customer: { select: { id: true, name: true } },
          enrollment: {
            select: { course: { select: { id: true, title: true } } },
          },
        },
      }),
      this.startOfDay(new Date()),
    ]);

    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * DAY_IN_MS);
    const monthStartDate = this.startOfDay(
      new Date(now.getFullYear(), now.getMonth(), 1),
    );

    let totalRevenue = 0;
    let todayRevenue = 0;
    let weekRevenue = 0;
    let monthRevenue = 0;

    for (const payment of capturedPayments) {
      const amount = Number(payment.amount);
      totalRevenue += amount;

      const paidAt = payment.paidAt ?? new Date();
      if (paidAt >= monthStartDate) {
        monthRevenue += amount;
      }
      if (paidAt >= weekStart) {
        weekRevenue += amount;
      }
      if (paidAt >= todayStart) {
        todayRevenue += amount;
      }
    }

    const newEnrollmentsThisMonth = await this.prismaService.enrollment.count({
      where: { enrolledAt: { gte: monthStartDate } },
    });

    const newCustomersThisMonth = await this.prismaService.customer.count({
      where: { createdAt: { gte: monthStartDate } },
    });

    const recentActivity = [
      ...recentEnrollments.map((enrollment) => ({
        type: 'enrollment' as const,
        id: enrollment.id,
        title: `${enrollment.customer.name} enrolled in ${enrollment.course.title}`,
        createdAt: enrollment.enrolledAt,
      })),
      ...recentPayments.map((payment) => ({
        type: 'payment' as const,
        id: payment.id,
        title: `${payment.customer?.name ?? 'Customer'} paid ₹${Number(
          payment.amount,
        ).toFixed(2)}`,
        createdAt: payment.createdAt,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      stats: {
        customers,
        courses,
        publishedCourses: await this.prismaService.course.count({
          where: { deletedAt: null, status: 'PUBLISHED' },
        }),
        trainers,
        enrollments: allEnrollments,
        activeEnrollments,
        completedEnrollments,
        certificates,
        newCustomersThisMonth,
        newEnrollmentsThisMonth,
        revenue: {
          today: todayRevenue,
          week: weekRevenue,
          month: monthRevenue,
          total: totalRevenue,
        },
      },
      recentActivity: recentActivity.slice(0, 10),
    };
  }

  async revenue(days = 30) {
    const start = this.startOfDay(new Date(Date.now() - (days - 1) * DAY_IN_MS));

    const payments = await this.prismaService.payment.findMany({
      where: {
        status: PaymentStatus.CAPTURED,
        paidAt: { gte: start },
      },
      select: { amount: true, paidAt: true },
    });

    const byDate = new Map<string, number>();

    for (const payment of payments) {
      const key = this.formatDate(payment.paidAt ?? new Date());
      byDate.set(key, (byDate.get(key) ?? 0) + Number(payment.amount));
    }

    const series = this.buildDailySeries(start, days).map((date) => ({
      date,
      amount: byDate.get(date) ?? 0,
    }));

    const total = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);

    return { series, total };
  }

  async enrollments(days = 30) {
    const start = this.startOfDay(new Date(Date.now() - (days - 1) * DAY_IN_MS));

    const enrollments = await this.prismaService.enrollment.findMany({
      where: { enrolledAt: { gte: start } },
      select: { enrolledAt: true },
    });

    const byDate = new Map<string, number>();

    for (const enrollment of enrollments) {
      const key = this.formatDate(enrollment.enrolledAt);
      byDate.set(key, (byDate.get(key) ?? 0) + 1);
    }

    const series = this.buildDailySeries(start, days).map((date) => ({
      date,
      count: byDate.get(date) ?? 0,
    }));

    return { series, total: enrollments.length };
  }

  async courses() {
    const courses = await this.prismaService.course.findMany({
      where: { deletedAt: null },
      include: {
        _count: { select: { enrollments: true } },
        enrollments: { select: { plan: { select: { price: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const top = courses
      .map((course) => ({
        id: course.id,
        title: course.title,
        enrollments: course._count.enrollments,
        revenue: course.enrollments.reduce(
          (sum, enrollment) => sum + Number(enrollment.plan?.price ?? 0),
          0,
        ),
      }))
      .sort((a, b) => b.enrollments - a.enrollments)
      .slice(0, 5);

    return { top };
  }

  async customers() {
    const monthStart = this.startOfDay(
      new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    );

    const [total, newThisMonth, recent] = await Promise.all([
      this.prismaService.customer.count({ where: { deletedAt: null } }),
      this.prismaService.customer.count({
        where: { deletedAt: null, createdAt: { gte: monthStart } },
      }),
      this.prismaService.customer.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: { id: true, name: true, email: true, createdAt: true },
      }),
    ]);

    return { total, newThisMonth, recent };
  }

  async payments() {
    const groups = await this.prismaService.payment.groupBy({
      by: ['status'],
      _count: { status: true },
      _sum: { amount: true },
    });

    const byStatus: Record<string, { count: number; amount: number }> = {
      CREATED: { count: 0, amount: 0 },
      CAPTURED: { count: 0, amount: 0 },
      FAILED: { count: 0, amount: 0 },
      REFUNDED: { count: 0, amount: 0 },
    };

    let total = 0;

    for (const group of groups) {
      const count = group._count.status;
      const amount = Number(group._sum.amount ?? 0);
      byStatus[group.status] = { count, amount };
      total += count;
    }

    return { byStatus, total };
  }

  private buildDailySeries(start: Date, days: number): string[] {
    const series: string[] = [];

    for (let i = 0; i < days; i += 1) {
      series.push(this.formatDate(new Date(start.getTime() + i * DAY_IN_MS)));
    }

    return series;
  }

  private startOfDay(date: Date): Date {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  private formatDate(date: Date): string {
    return date.toISOString().slice(0, 10);
  }
}
