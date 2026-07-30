# Analytics Module

## Purpose
Provide dashboard statistics and business insights for admin. Tracks revenue, enrollment trends, popular courses, customer growth, and other key metrics.

## Frontend

### Components (Admin)
| Component | Route | Description |
|-----------|-------|-------------|
| `DashboardPage` | `/admin` | Main admin dashboard with all metric cards |
| `StatCard` | — | Single metric — value, label, trend arrow, % change |
| `RevenueChart` | — | Line/bar chart — revenue by day/week/month |
| `EnrollmentChart` | — | Line chart — enrollment trends over time |
| `CoursePopularity` | — | Horizontal bar chart — top courses by enrollment |
| `CustomerGrowthChart` | — | Area chart — new customers over time |
| `PaymentStatusPie` | — | Pie chart — successful vs failed vs refunded payments |
| `RecentActivityFeed` | — | Real-time list of recent enrollments, payments |
| `StatsExportButton` | — | Export dashboard data as CSV/PDF |

### States
- **Loading**: Skeleton charts and stat cards
- **Empty**: "No data yet" when platform is new (first 24h)
- **Error**: Chart error boundary with retry
- **Date Range**: Selector — Last 7 days, Last 30 days, Last 90 days, Custom range

## Backend API

### Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/analytics/dashboard` | Admin | All dashboard stats |
| `GET` | `/api/analytics/revenue` | Admin | Revenue report (by period) |
| `GET` | `/api/analytics/enrollments` | Admin | Enrollment trends |
| `GET` | `/api/analytics/courses` | Admin | Course performance |
| `GET` | `/api/analytics/customers` | Admin | Customer growth |
| `GET` | `/api/analytics/payments` | Admin | Payment stats |

### Query Parameters

| Param | Type | Description |
|-------|------|-------------|
| `period` | string | `today` | `7d` | `30d` | `90d` | `1y` | `custom` |
| `fromDate` | date | Custom start |
| `toDate` | date | Custom end |

### Response Shape (Dashboard)

```typescript
{
  summary: {
    totalCustomers: number,
    totalCourses: number,
    totalEnrollments: number,
    activeEnrollments: number,
    completedCourses: number,
    totalRevenue: number,           // Decimal
    pendingPayments: number,
    failedPayments: number,
    certificatesIssued: number,
    newThisMonth: {
      customers: number,
      enrollments: number,
      revenue: number
    }
  },
  revenueOverTime: [
    { date: "2024-01-01", amount: 15000 },
    { date: "2024-01-02", amount: 22000 }
  ],
  enrollmentTrends: [
    { date: "2024-01-01", count: 5 },
    { date: "2024-01-02", count: 8 }
  ],
  popularCourses: [
    { courseId: "...", title: "React 101", enrollmentCount: 45, revenue: 135000 },
    { courseId: "...", title: "Node.js Advanced", enrollmentCount: 32, revenue: 96000 }
  ],
  paymentStatus: {
    captured: 120,
    failed: 5,
    refunded: 2
  },
  recentActivity: [
    { type: "enrollment", customer: "John Doe", course: "React 101", time: "2024-01-15T10:30:00Z" },
    { type: "payment", customer: "Jane Smith", amount: 2999, time: "2024-01-15T10:25:00Z" }
  ]
}
```

### Service Methods

| Method | Description |
|--------|-------------|
| `getDashboardSummary(period)` | Aggregate counts from Customer, Enrollment, Payment, Certificate tables |
| `getRevenueOverTime(period)` | Daily/weekly/monthly revenue from Payment (status=captured) |
| `getEnrollmentTrends(period)` | New enrollments per day/week |
| `getPopularCourses(limit)` | Top N courses by enrollment count |
| `getPaymentStats(period)` | Group by status — captured, failed, refunded |
| `getRecentActivity(limit)` | Latest 10 events (enrollment + payment union) |
| `getCustomerGrowth(period)` | New customers per month |

## Database Schema

No dedicated Analytics table. All analytics are computed via aggregate queries on existing tables:

```typescript
// Example aggregates
const totalCustomers = await this.prisma.customer.count();
const totalRevenue = await this.prisma.payment.aggregate({
  where: { status: 'captured' },
  _sum: { amount: true }
});
const enrollmentsByCourse = await this.prisma.enrollment.groupBy({
  by: ['courseId'],
  _count: { id: true },
  orderBy: { _count: { id: 'desc' } },
  take: 10
});
const revenueByMonth = await this.prisma.payment.groupBy({
  by: ['paidAt'],
  where: { status: 'captured' },
  _sum: { amount: true }
});
```

### Performance Considerations

| Query | Optimization |
|-------|-------------|
| Dashboard summary | Single multi-aggregate query, no joins |
| Revenue over time | GROUP BY date_trunc('day', paid_at) with index on paidAt |
| Popular courses | Enrollment.courseId GROUP BY with LIMIT |
| Recent activity | UNION of Enrollment.createdAt and Payment.paidAt with ORDER BY + LIMIT |
| Large time ranges | Pre-aggregated materialized views (weekly/monthly rollups) |

## Module Relationships

```
AnalyticsModule
  ├── CustomersModule (reads customer counts)
  ├── EnrollmentsModule (reads enrollment stats)
  ├── PaymentsModule (reads revenue and payment stats)
  ├── CoursesModule (reads course counts)
  └── CertificatesModule (reads certificate counts)
```

### Reporting Queries

```typescript
// Dashboard summary — single optimized query
async getDashboardSummary() {
  const [
    customerCount,
    courseCount,
    enrollmentStats,
    revenueTotal,
    paymentStatusCounts,
    certCount
  ] = await Promise.all([
    this.prisma.customer.count(),
    this.prisma.course.count({ where: { status: 'published' } }),
    this.prisma.enrollment.groupBy({
      by: ['status'],
      _count: { id: true }
    }),
    this.prisma.payment.aggregate({
      where: { status: 'captured' },
      _sum: { amount: true }
    }),
    this.prisma.payment.groupBy({
      by: ['status'],
      _count: { id: true }
    }),
    this.prisma.certificate.count({ where: { status: { not: 'revoked' } } })
  ]);

  return { customerCount, courseCount, enrollmentStats, revenueTotal, paymentStatusCounts, certCount };
}
```
