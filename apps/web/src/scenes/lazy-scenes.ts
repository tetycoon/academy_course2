import { lazy } from 'react';

/**
 * Every WebGL scene is code-split here. `React.lazy` only triggers the import
 * when the element is actually rendered, and `Scene3D` refuses to render it on
 * low-capability devices — so three.js is never downloaded by a phone on a
 * data-saver connection, and never blocks first paint anywhere.
 */
export const LazyAvatarScene = lazy(() => import('./AvatarScene'));
export const LazyCourseScene = lazy(() => import('./CourseScene'));
export const LazyCertificateScene = lazy(() => import('./CertificateScene'));
export const LazyLoginScene = lazy(() => import('./LoginScene'));
