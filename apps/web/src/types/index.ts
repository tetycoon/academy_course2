export type CourseStatus = 'DRAFT' | 'COMING_SOON' | 'PUBLISHED' | 'ARCHIVED';

export interface CourseNotificationSubscriptionListItem {
  id: string;
  createdAt: string;
  customer: {
    id: string;
    name: string;
    email: string;
    mobile: string | null;
  };
  course: {
    id: string;
    title: string;
    slug: string;
    status: CourseStatus;
  };
}

export type CourseSort = 'newest' | 'popular' | 'price-asc' | 'price-desc';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
  path: string;
  statusCode: number;
}

export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  _count?: { courses: number };
}

export interface Trainer {
  id: string;
  name: string;
  qualification: string | null;
  experience: string | null;
  specialization: string | null;
  bio: string | null;
  image: string | null;
  _count?: { courses: number };
}

export interface CoursePlan {
  id: string;
  planName: string;
  price: number | string;
  /** Surcharge for customers outside India; 0 means none. */
  conventionalFee?: number | string;
  duration: string | null;
  features: string[] | null;
  validity: number | null;
  certAvailable: boolean;
}

export interface CourseCardPlan {
  id: string;
  planName: string;
  price: number | string;
  certAvailable: boolean;
}

export interface CourseCard {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  banner: string | null;
  duration: string | null;
  status: CourseStatus;
  isFree: boolean;
  featuredOrder: number | null;
  createdAt: string;
  category: Category | null;
  trainer: Trainer | null;
  plans: CourseCardPlan[];
  _count: { enrollments: number };
}

export interface RecordedVideo {
  id: string;
  moduleName: string | null;
  title: string;
  videoUrl: string;
  duration: string | null;
  order: number;
  isFree: boolean;
  isR2Backed?: boolean;
  uploadStatus?: 'PENDING' | 'READY' | 'FAILED';
}

export interface Material {
  id: string;
  moduleName?: string | null;
  title: string;
  type: string | null;
  fileSize: number | null;
  order: number;
}

export interface BatchSummary {
  id: string;
  name: string;
  slotTime: string | null;
  startDate: string | null;
}

export type CourseModuleLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface CourseSyllabusModule {
  level: CourseModuleLevel;
  title: string;
  topics: string[];
}

export interface CourseSyllabus {
  modules: CourseSyllabusModule[];
}

export interface CourseDetail extends CourseCard {
  status: CourseStatus;
  syllabus: CourseSyllabus | null;
  benefits: string[] | null;
  plans: CoursePlan[];
  videos: RecordedVideo[];
  materials: Material[];
  batches: BatchSummary[];
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN';
}

export interface AdminLoginResult {
  admin: AdminUser;
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface AdminOtpLoginInput {
  email: string;
  otp: string;
}

/**
 * Why an OTP is being requested. Login purposes require an existing, eligible
 * account before any code is generated; REGISTRATION is for checkout/sign-up,
 * where the address is expected to be new.
 */
export type OtpPurpose = 'STUDENT_LOGIN' | 'ADMIN_LOGIN' | 'REGISTRATION';

/** A country the platform accepts, with its dialling code. */
export interface SupportedCountry {
  country: string;
  countryCode: string;
}

/**
 * Price breakdown from the server. The frontend only ever displays these
 * figures — it never computes a total, so what is shown is always what will be
 * charged.
 */
export interface PriceQuote {
  currency: 'INR';
  coursePrice: number;
  conventionalFee: number;
  total: number;
  country: string;
  isInternational: boolean;
}

export type DeviceAccessRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface DeviceAccessRequest {
  id: string;
  enrollmentId: string;
  status: DeviceAccessRequestStatus;
  requestedAgent: string | null;
  requestedDeviceLabel?: string;
  currentDevice: string | null;
  decidedByEmail: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
  customer?: { id: string; name: string; email: string };
  enrollment?: {
    id: string;
    completedAt: string | null;
    course: { id: string; title: string };
  };
}

export interface CourseListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  search?: string;
  sort?: CourseSort;
  isFree?: boolean;
}

export interface AdminCourseListParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  search?: string;
  status?: CourseStatus;
}

export interface AdminCourseListItem {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  banner: string | null;
  duration: string | null;
  isFree: boolean;
  status: CourseStatus;
  featuredOrder: number | null;
  createdAt: string;
  category: { id: string; name: string } | null;
  trainer: { id: string; name: string } | null;
  plans: CourseCardPlan[];
  _count: { enrollments: number };
}

export interface CreateCourseInput {
  title: string;
  slug?: string;
  description?: string;
  banner?: string;
  duration?: string;
  syllabus?: Record<string, unknown>;
  benefits?: string[];
  status?: CourseStatus;
  isFree?: boolean;
  featuredOrder?: number | null;
  categoryId?: string | null;
  trainerId?: string | null;
}

export type UpdateCourseInput = Partial<CreateCourseInput>;

export interface CreateTrainerInput {
  name: string;
  qualification?: string;
  experience?: string;
  specialization?: string;
  bio?: string;
  image?: string;
}

export type UpdateTrainerInput = Partial<CreateTrainerInput>;

export interface CreateCoursePlanInput {
  courseId: string;
  planName: string;
  price: number;
  /** Surcharge applied only to customers outside India; 0 means none. */
  conventionalFee?: number;
  duration?: string;
  features?: string[];
  validity?: number;
  certAvailable?: boolean;
}

export type UpdateCoursePlanInput = Partial<
  Omit<CreateCoursePlanInput, 'courseId'>
>;

// ---- Admin module types ----

export type CustomerRef = { id: string; name: string; email: string };
export type CourseRef = { id: string; title: string };

export interface CustomerListItem {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  city: string | null;
  state: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  _count: { enrollments: number; payments: number };
}

export interface CustomerDetail extends CustomerListItem {
  enrollments: {
    id: string;
    status: EnrollmentStatusType;
    progress: number;
    enrolledAt: string;
    course: { id: string; title: string; slug: string; banner: string | null };
  }[];
  payments: PaymentListItem[];
}

export interface UpdateCustomerInput {
  name?: string;
  /** WhatsApp number, national part only — validated per country server-side. */
  mobile?: string;
  /** ISO 3166-1 alpha-2. */
  country?: string;
  city?: string;
  state?: string;
}

export type CourseAccessType = 'ADMIN_ACCESS' | 'FREE' | 'PAID_COURSE_INVITATION';

export interface CourseAccessInvitationDetail {
  id: string;
  token: string;
  email: string;
  customerName: string;
  phone?: string | null;
  location?: string | null;
  accessType: CourseAccessType;
  price: number;
  status: 'PENDING' | 'USED' | 'EXPIRED' | 'CANCELLED';
  isExpired: boolean;
  expiresAt?: string | null;
  usedAt?: string | null;
  course: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    banner: string | null;
    isFree: boolean;
  };
}

export interface AcceptInvitationResult {
  success: boolean;
  requiresPayment: boolean;
  enrollmentId?: string;
  courseId?: string;
  redirectUrl?: string;
  orderId?: string;
  amount?: number;
  currency?: string;
  keyId?: string;
  customerEmail?: string;
  customerName?: string;
}

export interface CreateInviteCustomerInput {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  courseId: string;
  accessType: CourseAccessType | 'PAID';
  price?: number;
  sendInvitation?: boolean;
}

export interface ImportCustomerRow {
  name: string;
  email: string;
  phone?: string;
  location?: string;
  price?: number;
}

export interface ImportCustomersInput {
  courseId: string;
  accessType: CourseAccessType | 'PAID';
  price?: number;
  sendInvitation?: boolean;
  customers: ImportCustomerRow[];
}

export interface ImportCustomersResult {
  total: number;
  createdCustomers: number;
  existingCustomers: number;
  createdEnrollments: number;
  skippedEnrollments: number;
  invitationsSent: number;
  errors: Array<{ email: string; error: string }>;
}

export type EnrollmentStatusType = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type SessionStatusType = 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
export type CertificateStatusType = 'GENERATED' | 'SENT' | 'REVOKED';
export type NotificationTypeType =
  | 'OTP'
  | 'PAYMENT'
  | 'ENROLLMENT'
  | 'SESSION'
  | 'CERTIFICATE'
  | 'NEW_COURSE';
export type NotificationChannelType = 'EMAIL' | 'WHATSAPP' | 'IN_APP';
export type NotificationStatusType = 'PENDING' | 'SENT' | 'FAILED';
export type PaymentStatusType = 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
export type MaterialTypeType = 'PDF' | 'DOC' | 'LINK' | 'ZIP';

export interface EnrollmentListItem {
  id: string;
  status: EnrollmentStatusType;
  progress: number;
  enrolledAt: string;
  completedAt: string | null;
  customer: { id: string; name: string; email: string; mobile: string | null };
  course: { id: string; title: string; slug: string; banner: string | null };
  plan: { id: string; planName: string; price: number | string } | null;
  trainer: { id: string; name: string } | null;
  batch: { id: string; name: string; slotTime: string | null } | null;
}

export interface EnrollmentDetail extends EnrollmentListItem {
  payment: PaymentListItem | null;
  certificate: { id: string; certificateId: string; status: CertificateStatusType } | null;
}

export interface UpdateEnrollmentTrainerInput {
  trainerId: string;
}
export interface UpdateEnrollmentBatchInput {
  batchId: string;
}
export interface UpdateEnrollmentProgressInput {
  progress: number;
}

export interface BatchListItem {
  id: string;
  name: string;
  slotTime: string | null;
  meetingLink: string | null;
  startDate: string | null;
  endDate: string | null;
  course: CourseRef | null;
  trainer: { id: string; name: string } | null;
  _count: { enrollments: number };
}

export interface CreateBatchInput {
  name: string;
  courseId?: string | null;
  trainerId?: string | null;
  slotTime?: string;
  meetingLink?: string;
  startDate?: string;
  endDate?: string;
}
export type UpdateBatchInput = Partial<CreateBatchInput>;

export interface AssignBatchCustomersInput {
  customerIds: string[];
}

export interface SessionListItem {
  id: string;
  title: string;
  meetingLink: string;
  scheduledAt: string;
  duration: number | null;
  status: SessionStatusType;
  course: CourseRef;
  trainer: { id: string; name: string } | null;
  batch: { id: string; name: string } | null;
}

export interface CreateSessionInput {
  courseId: string;
  trainerId?: string;
  batchId?: string;
  title: string;
  meetingLink: string;
  scheduledAt: string;
  duration?: number;
  status?: SessionStatusType;
}
export type UpdateSessionInput = Partial<CreateSessionInput>;

export interface AdminVideo {
  id: string;
  moduleName: string | null;
  title: string;
  /** Present only for legacy media; private R2 locations are never returned. */
  videoUrl?: string;
  duration: string | null;
  order: number;
  isFree: boolean;
  isR2Backed?: boolean;
  uploadStatus?: 'PENDING' | 'READY' | 'FAILED';
}

export interface CreateVideoInput {
  courseId: string;
  moduleName?: string;
  title: string;
  videoUrl: string;
  duration?: string;
  order?: number;
  isFree?: boolean;
}
export type UpdateVideoInput = Partial<Omit<CreateVideoInput, 'courseId'>>;

export interface AdminMaterial {
  id: string;
  courseId: string;
  moduleName?: string | null;
  title: string;
  /** Present only for legacy media; private R2 locations are never returned. */
  fileUrl?: string;
  type: MaterialTypeType | null;
  fileSize: number | null;
  order: number;
  course: CourseRef;
  isR2Backed?: boolean;
  uploadStatus?: 'PENDING' | 'READY' | 'FAILED';
}

export interface CreateMaterialInput {
  courseId: string;
  moduleName?: string;
  title: string;
  fileUrl: string;
  type?: MaterialTypeType;
  fileSize?: number;
  order?: number;
}
export type UpdateMaterialInput = Partial<Omit<CreateMaterialInput, 'courseId'>>;

export interface CertificateListItem {
  id: string;
  certificateId: string;
  certificateUrl: string | null;
  status: CertificateStatusType;
  issuedAt: string;
  studentName?: string;
  customer: CustomerRef;
  course: CourseRef;
}

export interface CorrectCertificateNameInput {
  id: string;
  studentName: string;
  reason?: string;
}

export interface GenerateCertificateInput {
  customerId: string;
  courseId: string;
  enrollmentId?: string;
  certificateUrl?: string;
}

export interface CertificateVerifyResult {
  valid: boolean;
  certificateId: string;
  status: CertificateStatusType;
  issuedAt: string;
  customerName: string;
  courseTitle: string;
  certificateUrl: string | null;
}

export interface NotificationListItem {
  id: string;
  type: NotificationTypeType;
  channel: NotificationChannelType;
  title: string;
  message: string | null;
  status: NotificationStatusType;
  sentAt: string | null;
  readAt: string | null;
  createdAt: string;
  customer: CustomerRef;
}

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorRole: 'ADMIN' | 'CUSTOMER' | null;
  actorEmail: string | null;
  actorName: string | null;
  action: string;
  method: string | null;
  path: string | null;
  resourceType: string | null;
  resourceId: string | null;
  statusCode: number | null;
  success: boolean;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

/**
 * Authentication session as exposed to admins. Refresh-token hashes and every
 * other secret stay server-side — the API selects these fields explicitly.
 */
export interface AuthSessionSummary {
  id: string;
  userId: string;
  role: 'ADMIN' | 'CUSTOMER';
  ipAddress: string | null;
  userAgent: string | null;
  lastUsedAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  revokedAt: string | null;
  revocationReason: 'LOGOUT' | 'NEW_LOGIN' | 'REFRESH_REUSE' | 'EXPIRED' | 'ADMIN_ACTION' | null;
  createdAt: string;
  active: boolean;
  user: { id: string; name: string; email: string } | null;
}

export interface BlockedIp {
  id: string;
  ipAddress: string;
  reason: string;
  automatic: boolean;
  expiresAt: string | null;
  createdById: string | null;
  createdByEmail: string | null;
  createdAt: string;
  updatedAt: string;
  active: boolean;
}

export interface CreateBlockedIpInput {
  ipAddress: string;
  reason: string;
  /** Omit for a permanent block — only ever created deliberately by an admin. */
  expiresInMinutes?: number;
}

export interface SendNotificationInput {
  customerIds?: string[];
  courseId?: string;
  type: NotificationTypeType;
  channel: NotificationChannelType;
  title: string;
  message?: string;
}

export interface PaymentListItem {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amount: number | string;
  currency: string;
  status: PaymentStatusType;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  customer: { id: string; name: string; email: string } | null;
  bundle: { id: string; name: string } | null;
  enrollment: {
    id: string;
    course: { id: string; title: string };
    plan: { id: string; planName: string } | null;
  } | null;
}

export interface DashboardStats {
  customers: number;
  courses: number;
  publishedCourses: number;
  trainers: number;
  enrollments: number;
  activeEnrollments: number;
  completedEnrollments: number;
  certificates: number;
  newCustomersThisMonth: number;
  newEnrollmentsThisMonth: number;
  revenue: { today: number; week: number; month: number; total: number };
}

export interface DashboardData {
  stats: DashboardStats;
  recentActivity: {
    type: 'enrollment' | 'payment';
    id: string;
    title: string;
    createdAt: string;
  }[];
}

export interface RevenueData {
  series: { date: string; amount: number }[];
  total: number;
}

export interface EnrollmentTrendData {
  series: { date: string; count: number }[];
  total: number;
}

export interface TopCoursesData {
  top: { id: string; title: string; enrollments: number; revenue: number }[];
}

export interface PaymentBreakdownData {
  byStatus: Record<string, { count: number; amount: number }>;
  total: number;
}

// ---- Customer portal types ----

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  /** WhatsApp number, national part only. */
  mobile: string | null;
  /** Dialling code including the "+". */
  countryCode?: string | null;
  /** ISO 3166-1 alpha-2. */
  country?: string | null;
  city: string | null;
  state: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  role?: 'CUSTOMER';
}

export interface CustomerLoginResult {
  customer: CustomerProfile;
  accessToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface UpdateCustomerProfileInput {
  name?: string;
  /** WhatsApp number — validated against the country server-side. */
  mobile?: string;
  /** ISO 3166-1 alpha-2. */
  country?: string;
  city?: string;
  state?: string;
}

export interface WatchProgressInput {
  secondsWatched: number;
  completed?: boolean;
  durationSeconds?: number;
}

export interface WatchProgressState {
  secondsWatched: number;
  completed: boolean;
  lastWatchedAt: string | null;
}

export interface PortalVideo extends RecordedVideo {
  watchProgress: WatchProgressState | null;
}

export interface ContinueWatchingItem {
  course: {
    id: string;
    title: string;
    slug: string;
    banner: string | null;
  };
  video: {
    id: string;
    title: string;
    moduleName: string | null;
    duration: string | null;
  };
  secondsWatched: number;
  lastWatchedAt: string;
}

export interface PortalSession {
  id: string;
  courseId: string;
  trainerId: string | null;
  batchId: string | null;
  title: string;
  meetingLink: string;
  scheduledAt: string;
  duration: number | null;
  status: SessionStatusType;
  course: { id: string; title: string; banner: string | null };
  trainer: { id: string; name: string } | null;
  batch: { id: string; name: string } | null;
}

export interface EnrollFreeResult {
  id: string;
  courseId: string;
  status: EnrollmentStatusType;
  course: {
    id: string;
    slug: string;
    title: string;
  };
}

export interface PortalEnrollment {
  id: string;
  customerId: string;
  courseId: string;
  planId: string | null;
  trainerId: string | null;
  batchId: string | null;
  status: EnrollmentStatusType;
  progress: number;
  enrolledAt: string;
  completedAt: string | null;
  course: {
    id: string;
    title: string;
    slug: string;
    description?: string | null;
    banner: string | null;
    duration: string | null;
    _count?: { videos: number };
  };
  plan: { id: string; planName: string; price: number | string } | null;
  trainer: { id: string; name: string } | null;
  batch: {
    id: string;
    name: string;
    slotTime: string | null;
    meetingLink: string | null;
    startDate: string | null;
    endDate: string | null;
  } | null;
  certificate: {
    id: string;
    certificateId: string;
    status: CertificateStatusType;
  } | null;
  totalVideos: number;
  watchedVideos: number;
  completedVideos: number;
}

export interface PortalMaterial {
  id: string;
  courseId: string;
  moduleName?: string | null;
  title: string;
  fileUrl?: string;
  type: MaterialTypeType | null;
  fileSize: number | null;
  order: number;
  isR2Backed?: boolean;
  uploadStatus?: 'PENDING' | 'READY' | 'FAILED';
}

export interface MaterialDownload {
  fileUrl: string;
  title: string;
  type: MaterialTypeType | null;
  fileSize: number | null;
  courseId: string;
  courseTitle: string;
}

export interface PortalNotification {
  id: string;
  type: NotificationTypeType;
  channel: NotificationChannelType;
  title: string;
  message: string | null;
  status: NotificationStatusType;
  sentAt: string | null;
  readAt: string | null;
  createdAt: string;
}

// ---- Checkout & payments (Phase 5) ----

export interface CheckoutCustomerData {
  name: string;
  email: string;
  mobile: string;
  country: string;
  city?: string;
  state?: string;
}

export interface CreateOrderInput {
  courseId?: string;
  planId?: string;
  bundleId?: string;
  customerData: CheckoutCustomerData;
}

export interface CreateOrderResult {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  customerEmail: string;
  customerName: string;
}

export interface VerifyPaymentInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface VerifyPaymentResult {
  success: boolean;
  enrollmentId: string | null;
  bundleId: string | null;
  customer: { id: string; name: string; email: string } | null;
}

export interface OtpVerifyResult {
  message: string;
  customerExists: boolean;
}

export interface MyPaymentListItem {
  id: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amount: number | string;
  currency: string;
  status: PaymentStatusType;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  course: { id: string; title: string; slug: string } | null;
  plan: { id: string; planName: string } | null;
  bundle: { id: string; name: string; slug: string } | null;
  enrollment: { id: string; status: EnrollmentStatusType } | null;
}

export interface InvoiceData {
  invoiceNumber: string;
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  status: PaymentStatusType;
  currency: string;
  amount: number;
  customer: {
    name: string;
    email: string;
    mobile: string | null;
    city: string | null;
    state: string | null;
  };
  course: { id: string; title: string } | null;
  plan: { id: string; planName: string } | null;
  bundle: { id: string; name: string } | null;
  paidAt: string | null;
  refundedAt: string | null;
  issuedAt: string;
}

// ---- Course bundles (Phase 6) ----

export interface CourseBundleItem {
  id: string;
  courseId: string;
  planId: string;
  order: number;
  course: {
    id: string;
    title: string;
    slug: string;
    banner: string | null;
    duration: string | null;
    description: string | null;
  };
  plan: { id: string; planName: string; price: number | string; certAvailable: boolean };
}

export interface CourseBundle {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  banner: string | null;
  originalPrice: number | string;
  offerPrice: number | string;
  currency: string;
  status: CourseStatus;
  validity: number | null;
  features: string[] | null;
  createdAt: string;
  items: CourseBundleItem[];
}

export interface AdminBundleListItem extends CourseBundle {
  _count: { payments: number };
}

export interface CreateBundleInput {
  name: string;
  slug?: string;
  description?: string;
  banner?: string;
  offerPrice: number;
  validity?: number;
  features?: string[];
  status?: CourseStatus;
  items: { courseId: string; planId: string; order?: number }[];
}

export type UpdateBundleInput = Partial<CreateBundleInput>;

// ---- Course Q&A types ----

export type QuestionStatusType = 'OPEN' | 'ANSWERED' | 'CLOSED';

export interface CourseAnswer {
  id: string;
  questionId: string;
  customerId: string | null;
  adminId: string | null;
  body: string;
  isBestAnswer: boolean;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; name: string; email: string } | null;
  admin?: { id: string; name: string; email: string; role: string } | null;
}

export interface CourseQuestion {
  id: string;
  courseId: string;
  customerId: string;
  videoId: string | null;
  title: string;
  body: string;
  status: QuestionStatusType;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; name: string; email: string };
  video?: { id: string; title: string; moduleName?: string | null } | null;
  course?: { id: string; title: string; slug: string } | null;
  answers: CourseAnswer[];
  _count?: { answers: number };
}

export interface CreateQuestionInput {
  title: string;
  body: string;
  videoId?: string;
}

export interface CreateAnswerInput {
  body: string;
}

export type SessionQuizStatusType = 'NOT_STARTED' | 'FAILED' | 'PASSED';

export interface AdminQuiz {
  id: string;
  courseId: string;
  sessionNumber: number;
  sessionTitle: string;
  title: string;
  description: string | null;
  passingScore: number;
  timeLimitMinutes: number | null;
  isRequiredForCompletion: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  questionCount: number;
  attemptCount: number;
  totalPoints: number;
}

export interface AdminQuizQuestion {
  id: string;
  quizId: string;
  sessionNumber: number;
  sessionTitle: string | null;
  moduleNumber: number | null;
  moduleTitle: string | null;
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  points: number;
  explanation: string | null;
  referenceTime: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateQuizInput {
  courseId: string;
  sessionNumber: number;
  sessionTitle: string;
  title: string;
  description?: string;
  passingScore?: number;
  timeLimitMinutes?: number;
  isRequiredForCompletion?: boolean;
  order?: number;
}

export interface UpdateQuizInput extends Partial<CreateQuizInput> {}

export interface CreateQuizQuestionInput {
  quizId?: string;
  sessionNumber: number;
  sessionTitle?: string;
  moduleNumber?: number;
  moduleTitle?: string;
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  points?: number;
  explanation?: string;
  referenceTime?: string;
  order?: number;
}

export interface UpdateQuizQuestionInput extends Partial<CreateQuizQuestionInput> {}

export interface PortalQuizItem {
  id: string;
  courseId: string;
  sessionNumber: number;
  sessionTitle: string;
  title: string;
  description: string | null;
  passingScore: number;
  timeLimitMinutes: number | null;
  isRequiredForCompletion: boolean;
  order: number;
  questionCount: number;
  totalPoints: number;
  status: SessionQuizStatusType;
  attemptCount: number;
  bestScore: number | null;
  bestPercentage: number | null;
  latestAttemptDate: string | null;
}

export interface PortalQuizQuestion {
  id: string;
  sessionNumber: number;
  sessionTitle: string | null;
  moduleNumber: number | null;
  moduleTitle: string | null;
  questionNumber: number;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  points: number;
  order: number;
}

export interface PortalQuizToTake {
  id: string;
  courseId: string;
  sessionNumber: number;
  sessionTitle: string;
  title: string;
  description: string | null;
  passingScore: number;
  timeLimitMinutes: number | null;
  isRequiredForCompletion: boolean;
  questionCount: number;
  totalPoints: number;
  previousAttemptsCount: number;
  questions: PortalQuizQuestion[];
}

export interface QuizAttemptSubmissionInput {
  answers: Array<{
    questionId: string;
    selectedOption: string | null;
  }>;
}

export interface QuizAttemptResult {
  attemptId: string;
  attemptNumber: number;
  score: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  passingScore: number;
  submittedAt: string;
  feedback: string;
  results: Array<{
    questionId: string;
    questionNumber: number;
    questionText: string;
    selectedOption: string | null;
    correctOption: string;
    isCorrect: boolean;
    pointsEarned: number;
    explanation: string | null;
    referenceTime: string | null;
  }>;
}

export interface QuizAttemptHistoryItem {
  id: string;
  attemptNumber: number;
  score: number;
  totalPoints: number;
  percentage: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string;
  createdAt: string;
}

export interface CertificateEligibility {
  courseId: string;
  courseTitle: string;
  eligible: boolean;
  courseContentCompleted: boolean;
  totalVideos: number;
  completedVideos: number;
  requiredQuizzesCount: number;
  passedQuizzesCount: number;
  allQuizzesPassed: boolean;
  quizzes: Array<{
    quizId: string;
    sessionNumber: number;
    sessionTitle: string;
    title: string;
    isRequiredForCompletion: boolean;
    status: SessionQuizStatusType;
    bestScore: number | null;
    totalPoints: number;
    percentage: number | null;
  }>;
  certificate: {
    id: string;
    certificateId: string;
    status: string;
    issuedAt: string;
    certificateUrl: string | null;
  } | null;
}
