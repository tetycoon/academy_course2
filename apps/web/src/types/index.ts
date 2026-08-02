export type CourseStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type CourseSort = 'newest' | 'popular';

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
}

export interface Material {
  id: string;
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

export interface CourseSyllabus {
  modules: string[];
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
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface LoginInput {
  email: string;
  password: string;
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
  duration?: string;
  features?: string[];
  validity?: number;
  certAvailable?: boolean;
}

export type UpdateCoursePlanInput = Partial<
  Omit<CreateCoursePlanInput, 'courseId'>
>;
