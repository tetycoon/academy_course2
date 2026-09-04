// Resolve media URLs against the API origin. When VITE_API_URL is unset we
// fall back to the current origin (the Vite dev server proxies both `/api`
// and `/uploads` to the API), so uploaded media never points at a port
// nothing listens on.
const API_FALLBACK =
  typeof window !== 'undefined'
    ? `${window.location.origin}/api`
    : 'http://localhost:4001/api';
const API_ORIGIN = (import.meta.env.VITE_API_URL || API_FALLBACK).replace(/\/api\/?$/, '');

/**
 * Uploaded files (course banners, recorded videos, materials, trainer photos)
 * are returned by the API as origin-relative paths (`/uploads/videos/...`).
 * The web app runs on a different origin/port than the API, so those paths
 * must be resolved against the API origin rather than rendered as-is.
 */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) {
    return '';
  }
  if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith('/') ? url : `/${url}`}`;
}

export function formatINR(value: number | string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return '—';
  }
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
